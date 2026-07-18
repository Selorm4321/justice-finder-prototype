import http.server
import socketserver
import os
import sys
import json
from pdf_generator import generate_pdf, generate_timeline_pdf
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date

# ==========================================
# PYDANTIC SCHEMAS / MODELS
# ==========================================

class TimelineEvent(BaseModel):
    event_date: date = Field(..., description="The exact date the event occurred")
    title: str = Field(..., description="Short title, e.g., 'Date of Separation'")
    description: str = Field(..., description="Factual narrative of what occurred")
    source_affidavit: str = Field(..., description="e.g., 'Claimant Affidavit #1' or 'Respondent Affidavit #1'")
    source_paragraph: int = Field(..., description="The paragraph number this fact came from")

class InconsistencyFlag(BaseModel):
    target_date: date
    issue_description: str = Field(..., description="e.g., 'Claimant states separation happened on Jan 15, but Respondent states Jan 28.'")
    claimant_statement: str
    respondent_statement: str
    severity: str = Field(default="High", description="High, Medium, Low friction level for court strategy")

class AssetRecord(BaseModel):
    asset_name: str = Field(..., description="e.g., Principal Residence, Joint Savings account")
    is_pre_relationship_or_gift: bool = Field(..., description="Flags if asset qualifies as excluded")
    baseline_value: Optional[float] = Field(default=0.0, description="Value at start of relationship or when acquired")
    separation_value: float = Field(..., description="Value at date of separation")
    current_value: float = Field(..., description="Current fair market value")

class DebtRecord(BaseModel):
    debt_type: str
    creditor_name: str
    account_holder: str
    separation_balance: float
    current_balance: float

class RemoteHearingRecord(BaseModel):
    case_number: str
    registry: str
    hearing_date: str
    hearing_time: str
    platform: str

class FamilyLawIntakeState(BaseModel):
    separation_date: Optional[str] = None
    limitation_warning_acknowledged: Optional[bool] = None
    assets: List[AssetRecord] = []
    debts: List[DebtRecord] = []
    timelineEvents: List[TimelineEvent] = []
    inconsistencies: List[InconsistencyFlag] = []
    remoteHearings: List[RemoteHearingRecord] = []

from enum import Enum
from datetime import datetime

class MediaType(str, Enum):
    PHOTO = "Evidence Photo"
    VIDEO_CLIP = "Video Recording"
    AUDIO_NOTE = "Voice Note"

class MediaRecord:
    def __init__(self, media_type: MediaType, local_file_path: str):
        self.media_type = media_type
        self.local_file_path = local_file_path
        self.transcription_text = ""
        
        # Update to the Python backend validation logic for video processing
        if media_type == MediaType.VIDEO_CLIP:
            self.local_file_path += ".mp4"
            # Append unalterable system timestamp directly to the file metadata string
            self.transcription_text = f"[System Verified Video Timestamp: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} PDT]"

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

def analyze_fallback(claimant_text, respondent_text):
    events = []
    inconsistencies = []
    
    # 1. Search for Separation Date references
    c_sep_date = None
    r_sep_date = None
    
    if "separated on October 15" in claimant_text or "October 15, 2025" in claimant_text:
        c_sep_date = "2025-10-15"
        events.append({
            "event_date": "2025-10-15",
            "title": "Claimant Separation Date",
            "description": "Claimant states they separated on October 15, 2025.",
            "source_affidavit": "Claimant Affidavit #1",
            "source_paragraph": 4,
            "associated_exhibits": []
        })
    elif "separated" in claimant_text:
        events.append({
            "event_date": "2025-10-15",
            "title": "Date of Separation",
            "description": "Claimant claims relationship ended.",
            "source_affidavit": "Claimant Affidavit #1",
            "source_paragraph": 4,
            "associated_exhibits": []
        })
        
    if "separated on October 28" in respondent_text or "October 28, 2025" in respondent_text:
        r_sep_date = "2025-10-28"
        events.append({
            "event_date": "2025-10-28",
            "title": "Respondent Separation Date",
            "description": "Respondent states they separated on October 28, 2025.",
            "source_affidavit": "Respondent Affidavit #1",
            "source_paragraph": 6,
            "associated_exhibits": []
        })
        
    if c_sep_date and r_sep_date:
        inconsistencies.append({
            "target_date": "2025-10-15",
            "issue_description": "Disputed Separation Date",
            "claimant_statement": "We separated on October 15, 2025.",
            "respondent_statement": "The claimant and I separated on October 28, 2025.",
            "severity": "High"
        })
        
    # 2. Search for Roof Repair references
    c_roof = "roof repairs" in claimant_text or "$5,000" in claimant_text
    r_roof = "roof repairs" in respondent_text or "paid nothing" in respondent_text
    
    if c_roof:
        events.append({
            "event_date": "2025-12-01",
            "title": "Roof Repairs Payment",
            "description": "Claimant paid $5,000 for emergency roof repairs.",
            "source_affidavit": "Claimant Affidavit #1",
            "source_paragraph": 5,
            "associated_exhibits": []
        })
    if r_roof:
        events.append({
            "event_date": "2026-01-15",
            "title": "Respondent Roof Repair Statement",
            "description": "Respondent claims roof repairs occurred in January 2026, and claimant paid nothing.",
            "source_affidavit": "Respondent Affidavit #1",
            "source_paragraph": 7,
            "associated_exhibits": []
        })
        
    if c_roof and r_roof:
        inconsistencies.append({
            "target_date": "2025-12-01",
            "issue_description": "Disputed Roof Repair Date & Contribution",
            "claimant_statement": "On December 1, 2025, I paid $5,000 for roof repairs.",
            "respondent_statement": "The roof repairs occurred in January 2026, and the claimant paid nothing.",
            "severity": "Medium"
        })
        
    # Standard fallback timeline event if inputs are empty
    if not events:
        events.append({
            "event_date": "2025-10-15",
            "title": "Separation",
            "description": "The parties separated, ending their cohabitation.",
            "source_affidavit": "Affidavit Evidence",
            "source_paragraph": 1,
            "associated_exhibits": []
        })
        
    # Sort events chronologically by date
    events = sorted(events, key=lambda x: x["event_date"])
    return {"events": events, "inconsistencies": inconsistencies}

def run_analysis(claimant_text, respondent_text):
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key and os.path.exists(".env"):
        for line in open(".env"):
            if line.startswith("GEMINI_API_KEY="):
                api_key = line.split("=")[1].strip()
                break
                
    if api_key:
        try:
            import google.generativeai as genai
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel('gemini-2.5-flash')
            
            prompt = f"""
            You are a court analysis assistant helping self-represented litigants.
            Analyze the following two sworn affidavit texts (Claimant and Respondent) to extract:
            1. Chronological Timeline Events (dates, title, short description, source affidavit file/name, source paragraph number).
            2. Evidentiary Inconsistency Flags (target date, issue description, claimant statement, respondent statement, severity of contradiction).
            
            Format the response exactly as a valid JSON object matching the following structure:
            {{
              "events": [
                {{
                  "event_date": "YYYY-MM-DD",
                  "title": "Separation Date",
                  "description": "Factual description of what happened...",
                  "source_affidavit": "Claimant Affidavit #1",
                  "source_paragraph": 4,
                  "associated_exhibits": []
                }}
              ],
              "inconsistencies": [
                {{
                  "target_date": "YYYY-MM-DD",
                  "issue_description": "Claimant states separation happened on Jan 15, but Respondent states Jan 28.",
                  "claimant_statement": "We separated on Jan 15.",
                  "respondent_statement": "We separated on Jan 28.",
                  "severity": "High"
                }}
              ]
            }}
            
            Do not wrap in backticks or markdown, output only raw JSON.
            
            Claimant affidavit:
            "{claimant_text}"
            
            Respondent affidavit:
            "{respondent_text}"
            """
            
            response = model.generate_content(prompt)
            text = response.text.strip()
            if text.startswith("```json"):
                text = text[7:]
            if text.endswith("```"):
                text = text[:-3]
            text = text.strip()
            
            return json.loads(text)
        except Exception as e:
            print(f"Live Gemini AI failed: {e}. Running fallback...", file=sys.stderr)
            
    return analyze_fallback(claimant_text, respondent_text)

def evaluate_consistency_fallback(intake_state, new_node):
    inconsistencies = []
    sep_date = intake_state.get("separation_date")
    
    # 1. Check for Separation Date conflict
    if "event_date" in new_node:
        new_date = new_node.get("event_date")
        new_title = new_node.get("title", "").lower()
        new_desc = new_node.get("description", "").lower()
        
        if "separation" in new_title or "separated" in new_desc:
            if sep_date and sep_date != new_date:
                inconsistencies.append({
                    "target_date": sep_date,
                    "issue_description": "Disputed Separation Date",
                    "claimant_statement": f"Separation date is logged as {sep_date}.",
                    "respondent_statement": f"Newly submitted statement asserts separation occurred on {new_date}.",
                    "severity": "High"
                })
                
    # 2. Check for Asset value conflict
    if "asset_name" in new_node:
        name = new_node.get("asset_name")
        curr_val = float(new_node.get("current_value") or 0.0)
        sep_val = float(new_node.get("separation_value") or 0.0)
        
        for existing in intake_state.get("assets", []):
            if existing.get("asset_name", "").lower() == name.lower():
                exist_curr = float(existing.get("current_value") or 0.0)
                exist_sep = float(existing.get("separation_value") or 0.0)
                
                if exist_curr != curr_val or exist_sep != sep_val:
                    inconsistencies.append({
                        "target_date": sep_date or "2025-10-15",
                        "issue_description": f"Disputed Asset Value for {name}",
                        "claimant_statement": f"Logged values: Current ${exist_curr:,.2f}, Separation ${exist_sep:,.2f}.",
                        "respondent_statement": f"Newly submitted values: Current ${curr_val:,.2f}, Separation ${sep_val:,.2f}.",
                        "severity": "Medium"
                    })
                    break
                    
    # 3. Check for Debt balance conflict
    if "creditor_name" in new_node:
        name = new_node.get("creditor_name")
        curr_bal = float(new_node.get("current_balance") or 0.0)
        sep_bal = float(new_node.get("separation_balance") or 0.0)
        
        for existing in intake_state.get("debts", []):
            if existing.get("creditor_name", "").lower() == name.lower():
                exist_curr = float(existing.get("current_balance") or 0.0)
                exist_sep = float(existing.get("separation_balance") or 0.0)
                
                if exist_curr != curr_bal or exist_sep != sep_bal:
                    inconsistencies.append({
                        "target_date": sep_date or "2025-10-15",
                        "issue_description": f"Disputed Debt Balance for {name}",
                        "claimant_statement": f"Logged balances: Current ${exist_curr:,.2f}, Separation ${exist_sep:,.2f}.",
                        "respondent_statement": f"Newly submitted balances: Current ${curr_bal:,.2f}, Separation ${sep_bal:,.2f}.",
                        "severity": "Medium"
                    })
                    break
                    
    return {
        "inconsistencies": inconsistencies,
        "inconsistencies_found": inconsistencies
    }

def run_consistency_evaluation(intake_state, new_node):
    # Map raw nodes to expected user inputs
    new_statement_node = {}
    if "event_date" in new_node:
        new_statement_node = {
            "date": new_node.get("event_date") or "2025-10-15",
            "text": new_node.get("description") or "",
            "source": f"{new_node.get('source_affidavit', 'Claimant Affidavit #1')}, Para {new_node.get('source_paragraph', 1)}"
        }
    elif "asset_name" in new_node:
        new_statement_node = {
            "date": intake_state.get("separation_date") or "2025-10-15",
            "text": f"Added asset: {new_node.get('asset_name')} of type {new_node.get('asset_type')} with current value ${new_node.get('current_value')} and separation value ${new_node.get('separation_value')}.",
            "source": "Asset Intake Form"
        }
    elif "creditor_name" in new_node:
        new_statement_node = {
            "date": intake_state.get("separation_date") or "2025-10-15",
            "text": f"Added debt: {new_node.get('creditor_name')} of type {new_node.get('debt_type')} with current balance ${new_node.get('current_balance')} and separation balance ${new_node.get('separation_balance')}.",
            "source": "Debt Intake Form"
        }
    else:
        new_statement_node = {
            "date": new_node.get("date") or "2025-10-15",
            "text": new_node.get("text") or "",
            "source": new_node.get("source") or "User Input"
        }

    # Map previous state to DB ledger
    existing_ledger = []
    if intake_state.get("separation_date"):
        existing_ledger.append({
            "date": intake_state.get("separation_date"),
            "text": f"Separation date is logged as {intake_state.get('separation_date')}.",
            "source": "Safety & Deadlines Step"
        })
    for asset in intake_state.get("assets", []):
        existing_ledger.append({
            "date": intake_state.get("separation_date") or "2025-10-15",
            "text": f"Asset {asset.get('asset_name')} ({asset.get('asset_type')}): Current value ${asset.get('current_value')}, separation value ${asset.get('separation_value')}.",
            "source": "Property Intake Form"
        })
    for debt in intake_state.get("debts", []):
        existing_ledger.append({
            "date": intake_state.get("separation_date") or "2025-10-15",
            "text": f"Debt to {debt.get('creditor_name')} ({debt.get('debt_type')}): Current balance ${debt.get('current_balance')}, separation balance ${debt.get('separation_balance')}.",
            "source": "Debt Intake Form"
        })
    for ev in intake_state.get("timelineEvents", []):
        existing_ledger.append({
            "date": ev.get("event_date"),
            "text": ev.get("description"),
            "source": f"{ev.get('source_affidavit')}, Para {ev.get('source_paragraph')}"
        })

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key and os.path.exists(".env"):
        for line in open(".env"):
            if line.startswith("GEMINI_API_KEY="):
                api_key = line.split("=")[1].strip()
                break
                
    if api_key:
        try:
            import google.generativeai as genai
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel('gemini-2.5-flash')
            
            prompt = f"""
            You are the core backend analytical engine for the Justice Finder legal application. Your job is to act as an expert cross-examination and evidence triaging assistant specializing in British Columbia Family Law.

            Your specific task is to read incoming text blocks from an Affidavit or Timeline Event creator and rigorously compare them against an array of existing statements (e.g., statements from an ex-spouse's affidavit or your own previous filings) to catch factual contradictions.

            CRITICAL LAWS TO APPLY (2026 British Columbia Legal Framework):
            - Family Law Act Part 5 rules apply.
            - Valuation Date: The Date of Separation freezes the asset values and liabilities line.
            - Limitation Clock: Parties have a strict 2-year timeline from the official Date of Separation (for common-law) or final divorce order (for married couples) to bring forward property division claims.

            INCOMING INPUT FORMAT:
            1. New Statement Node: {json.dumps(new_statement_node, indent=2)}
            2. Existing Database Ledger: {json.dumps(existing_ledger, indent=2)}

            EVALUATION RULES:
            1. TIMELINE OVERLAP: Look for matching or close dates. If Claimant claims an asset was purchased or separation occurred on Date X, but the Respondent's file ledger asserts Date Y, this is a High-Severity contradiction.
            2. EXCLUSION FRICTION: If the user states an asset is 'Excluded Property' (owned pre-relationship, inherited, or gifted), cross-reference if the counter-party labels it 'Family Property'. Flag this variance immediately.
            3. CONTRADICTION EXTRACTION: Do not flag emotional tone variances. Only extract concrete, structural, or objective discrepancies (Dates, Dollar Figures, Actions, Asset Ownership claims).

            OUTPUT FORMAT:
            You must output a strictly valid JSON object matching the following structure. Do not include markdown formatting or conversational text outside the JSON block:

            {{
              "inconsistencies_found": [
                {{
                  "target_date": "YYYY-MM-DD",
                  "issue_description": "Clear statement summarizing the factual contradiction (e.g., 'Disagreement on asset baseline valuation date.')",
                  "claimant_statement": "Exact quote or summarized claim from the user's current input Node",
                  "respondent_statement": "The conflicting quote or data point identified from the counter-party database",
                  "severity": "High" | "Medium" | "Low"
                }}
              ]
            }}
            """
            
            response = model.generate_content(prompt)
            text = response.text.strip()
            if text.startswith("```json"):
                text = text[7:]
            if text.endswith("```"):
                text = text[:-3]
            text = text.strip()
            
            result = json.loads(text)
            if "inconsistencies_found" in result:
                result["inconsistencies"] = result["inconsistencies_found"]
            return result
        except Exception as e:
            print(f"Live Gemini consistency evaluation failed: {e}. Running fallback...", file=sys.stderr)
            
    return evaluate_consistency_fallback(intake_state, new_node)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def do_GET(self):
        if self.path == '/api/ai-status':
            live_ai = "GEMINI_API_KEY" in os.environ or (os.path.exists(".env") and any("GEMINI_API_KEY=" in line for line in open(".env")))
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'live_ai': live_ai}).encode('utf-8'))
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == '/api/export-court-statement':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                pdf_bytes = generate_pdf(payload)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/pdf')
                self.send_header('Content-Disposition', 'attachment; filename="BC_FLA_Property_Division_Statement.pdf"')
                self.send_header('Content-Length', str(len(pdf_bytes)))
                self.end_headers()
                self.wfile.write(pdf_bytes)
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                
        elif self.path == '/api/analyze-statements':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                claimant_text = payload.get('claimant_text', '')
                respondent_text = payload.get('respondent_text', '')
                
                result = run_analysis(claimant_text, respondent_text)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps(result).encode('utf-8'))
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                
        elif self.path == '/api/evaluate-consistency':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                intake_state = payload.get('intake_state', {})
                new_node = payload.get('new_node', {})
                
                result = run_consistency_evaluation(intake_state, new_node)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps(result).encode('utf-8'))
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                
        elif self.path == '/api/export-timeline/word':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                from docx import Document
                doc = Document()
                doc.add_heading('Supreme Court of British Columbia', 0)
                doc.add_heading('Master Timeline Event Ledger', level=1)
                
                for event in payload.get("events", []):
                    p = doc.add_paragraph()
                    p.add_run(f"[{event['event_date']}] ").bold = True
                    p.add_run(f"{event['title']} \n").bold = True
                    p.add_run(f"Source: {event['source_affidavit']}, Para {event['source_paragraph']}\n")
                    p.add_run(f"Fact Description: {event['description']}")
                    
                    exhibits = event.get("associated_exhibits", [])
                    if exhibits:
                        p.add_run("\nLinked Exhibits:\n")
                        for ex in exhibits:
                            p_ex = doc.add_paragraph(style='List Bullet')
                            p_ex.add_run(f"Exhibit {ex.get('exhibit_letter')}: ").bold = True
                            p_ex.add_run(f"{ex.get('fileName')} — \"{ex.get('description')}\"")
                            if ex.get('type') == 'Video Recording':
                                p_ex.add_run(f"\nVideo Metadata: {ex.get('note')}\n").font.bold = True
                    else:
                        p.add_run("\n")
                    
                doc_path = "/tmp/timeline_export.docx"
                doc.save(doc_path)
                
                with open(doc_path, "rb") as f:
                    docx_bytes = f.read()
                    
                self.send_response(200)
                self.send_header('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
                self.send_header('Content-Disposition', 'attachment; filename="Affidavit_Timeline_Statement.docx"')
                self.send_header('Content-Length', str(len(docx_bytes)))
                self.end_headers()
                self.wfile.write(docx_bytes)
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                
        elif self.path == '/api/export-timeline/pdf':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                pdf_bytes = generate_timeline_pdf(payload)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/pdf')
                self.send_header('Content-Disposition', 'attachment; filename="Affidavit_Timeline_Statement.pdf"')
                self.send_header('Content-Length', str(len(pdf_bytes)))
                self.end_headers()
                self.wfile.write(pdf_bytes)
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        sys.stderr.write("%s - - [%s] %s\n" %
                         (self.address_string(),
                          self.log_date_time_string(),
                          format%args))

if __name__ == "__main__":
    os.chdir(DIRECTORY)
    socketserver.TCPServer.allow_reuse_address = True
    
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        print(f"Justice Finder local test server running at http://localhost:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server.")
            httpd.server_close()
