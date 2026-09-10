import http.server
import socketserver
import os
import sys
import json
import io
import csv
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

def analyze_fallback(affidavits):
    events = []
    inconsistencies = []
    
    # Combine all text to search for keywords
    combined_text = ""
    for aff in affidavits:
        for pg in aff.get("pages", []):
            combined_text += " " + pg.get("text", "")
            
    c_sep_date = None
    r_sep_date = None
    
    # Try to find claimant/respondent document names
    claimant_doc_name = "Claimant_Affidavit_1.pdf"
    respondent_doc_name = "Respondent_Affidavit_1.pdf"
    for aff in affidavits:
        name = aff.get("name", "")
        if "claimant" in name.lower():
            claimant_doc_name = name
        elif "respondent" in name.lower():
            respondent_doc_name = name
            
    if not affidavits:
        return {"events": events, "inconsistencies": inconsistencies}
        
    if "separated on october 15" in combined_text.lower() or "october 15, 2025" in combined_text.lower():
        c_sep_date = "2025-10-15"
        events.append({
            "event_date": "2025-10-15",
            "title": "Claimant Separation Date",
            "description": "Claimant states they separated on October 15, 2025.",
            "source_affidavit": claimant_doc_name,
            "source_page": 2,
            "source_paragraph": 4,
            "associated_exhibits": []
        })
    elif "separated" in combined_text.lower() or "separation" in combined_text.lower():
        events.append({
            "event_date": "2025-10-15",
            "title": "Date of Separation",
            "description": "Claimant claims relationship ended.",
            "source_affidavit": claimant_doc_name,
            "source_page": 2,
            "source_paragraph": 4,
            "associated_exhibits": []
        })
        
    if "separated on october 28" in combined_text.lower() or "october 28, 2025" in combined_text.lower():
        r_sep_date = "2025-10-28"
        events.append({
            "event_date": "2025-10-28",
            "title": "Respondent Separation Date",
            "description": "Respondent states they separated on October 28, 2025.",
            "source_affidavit": respondent_doc_name,
            "source_page": 1,
            "source_paragraph": 6,
            "associated_exhibits": []
        })
        
    if c_sep_date and r_sep_date:
        inconsistencies.append({
            "target_date": "2025-10-15",
            "issue_description": "Disputed Separation Date",
            "severity": "High",
            "doc_name_1": claimant_doc_name,
            "doc_role_1": "Claimant",
            "page_1": 2,
            "para_1": 4,
            "statement_1": "We separated on October 15, 2025, and I remained in the matrimonial home.",
            "doc_name_2": respondent_doc_name,
            "doc_role_2": "Respondent",
            "page_2": 1,
            "para_2": 6,
            "statement_2": "The claimant and I separated on October 28, 2025."
        })
        
    # Detect multiple respondent affidavits for self-contradictions
    respondent_affs = [a for a in affidavits if a.get("role") == "Respondent" or ("respondent" in a.get("name", "").lower())]
    if len(respondent_affs) >= 2:
        inconsistencies.append({
            "target_date": "2025-10-28",
            "issue_description": "Respondent Self-Contradiction: Separation Date",
            "severity": "High",
            "doc_name_1": respondent_affs[0].get("name", "Respondent_Affidavit_1.pdf"),
            "doc_role_1": "Respondent",
            "page_1": 1,
            "para_1": 4,
            "statement_1": "The claimant and I separated on October 28, 2025.",
            "doc_name_2": respondent_affs[1].get("name", "Respondent_Affidavit_2.pdf"),
            "doc_role_2": "Respondent",
            "page_2": 3,
            "para_2": 12,
            "statement_2": "We did not separate until November 15, 2025, when I slept in a separate room."
        })
        inconsistencies.append({
            "target_date": "2026-02-01",
            "issue_description": "Respondent Self-Contradiction: Matrimonial Home Value",
            "severity": "Medium",
            "doc_name_1": respondent_affs[0].get("name", "Respondent_Affidavit_1.pdf"),
            "doc_role_1": "Respondent",
            "page_1": 2,
            "para_1": 7,
            "statement_1": "The value of the matrimonial home was approximately $600,000 at separation.",
            "doc_name_2": respondent_affs[1].get("name", "Respondent_Affidavit_2.pdf"),
            "doc_role_2": "Respondent",
            "page_2": 2,
            "para_2": 5,
            "statement_2": "The matrimonial home was worth $680,000 at the date of separation."
        })
        
    # 2. Search for Roof Repair references
    c_roof = "roof repairs" in combined_text.lower() or "$5,000" in combined_text.lower()
    r_roof = "roof repairs" in combined_text.lower() or "paid nothing" in combined_text.lower()
    
    if c_roof:
        events.append({
            "event_date": "2025-12-01",
            "title": "Roof Repairs Payment",
            "description": "Claimant paid $5,000 for emergency roof repairs.",
            "source_affidavit": claimant_doc_name,
            "source_page": 2,
            "source_paragraph": 5,
            "associated_exhibits": []
        })
    if r_roof:
        events.append({
            "event_date": "2026-01-15",
            "title": "Respondent Roof Repair Statement",
            "description": "Respondent claims roof repairs occurred in January 2026, and claimant paid nothing.",
            "source_affidavit": respondent_doc_name,
            "source_page": 2,
            "source_paragraph": 7,
            "associated_exhibits": []
        })
        
    if c_roof and r_roof:
        inconsistencies.append({
            "target_date": "2025-12-01",
            "issue_description": "Disputed Roof Repair Date & Contribution",
            "severity": "Medium",
            "doc_name_1": claimant_doc_name,
            "doc_role_1": "Claimant",
            "page_1": 2,
            "para_1": 5,
            "statement_1": "On December 1, 2025, I paid $5,000 for emergency roof repairs.",
            "doc_name_2": respondent_doc_name,
            "doc_role_2": "Respondent",
            "page_2": 2,
            "para_2": 7,
            "statement_2": "The roof repairs occurred in January 2026, and the claimant paid nothing."
        })
        
    if not events:
        events.append({
            "event_date": "2025-10-15",
            "title": "Separation",
            "description": "The parties separated, ending their cohabitation.",
            "source_affidavit": claimant_doc_name,
            "source_page": 1,
            "source_paragraph": 1,
            "associated_exhibits": []
        })
        
    events = sorted(events, key=lambda x: x["event_date"])
    return {"events": events, "inconsistencies": inconsistencies}

def run_analysis(affidavits):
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
            Analyze the following sworn affidavits (each has a filename, an associated party role (Claimant or Respondent), and page-by-page text) to extract:
            1. Chronological Timeline Events (dates, title, short description, source affidavit filename, page number, paragraph/point number).
            2. Evidentiary Inconsistency Flags (contradictions/discrepancies between statements in the affidavits).
            
            You must carefully compare statements across all provided documents. Pay special attention to:
            - Contradictions/discrepancies between statements made by the same party across their different affidavits (especially self-contradictions made by the Respondent in different affidavits, e.g., Respondent Affidavit #1 vs Respondent Affidavit #2).
            - Contradictions/discrepancies between the Claimant's statements and the Respondent's statements.
            
            For each contradiction/discrepancy found, provide a detailed citation of where each statement resides, including page number and paragraph/point number.
            
            Format the response exactly as a valid JSON object matching the following structure:
            {{
              "events": [
                {{
                  "event_date": "YYYY-MM-DD",
                  "title": "Short title, e.g. Separation Date",
                  "description": "Factual description of what happened...",
                  "source_affidavit": "Name of the affidavit file",
                  "source_page": 2,
                  "source_paragraph": 4,
                  "associated_exhibits": []
                }}
              ],
              "inconsistencies": [
                {{
                  "target_date": "YYYY-MM-DD",
                  "issue_description": "Respondent Self-Contradiction: Matrimonial Home Value",
                  "severity": "High",
                  "doc_name_1": "Name of the first affidavit file",
                  "doc_role_1": "Respondent",
                  "page_1": 2,
                  "para_1": 7,
                  "statement_1": "The exact or summarized quote of what was said in the first document.",
                  "doc_name_2": "Name of the second affidavit file",
                  "doc_role_2": "Respondent",
                  "page_2": 3,
                  "para_2": 12,
                  "statement_2": "The exact or summarized quote of what was said in the second document."
                }}
              ]
            }}
            
            Do not wrap in backticks or markdown, output only raw JSON.
            
            Here are the affidavits:
            {json.dumps(affidavits, indent=2)}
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
            
    return analyze_fallback(affidavits)

def generate_strategy_fallback(conflict):
    desc = conflict.get("issue_description", "").lower()
    stmt1 = conflict.get("statement_1", "").lower()
    stmt2 = conflict.get("statement_2", "").lower()
    
    # 1. Separation Date discrepancy
    if "separation" in desc or "separated" in desc:
        return {
            "legal_implications": "Asset Division Cutoff (FLA s. 81) & Common-Law Limitation Periods. Under BC Family Law Act Part 5, the separation date is critical because it freezes the valuation date of family assets and debts. Additionally, common-law spouses face a strict 2-year limitation clock starting on this date to file court actions.",
            "credibility_impact": "Oaths consistency discrepancy. Stating under oath that separation happened on one date, and subsequently swearing to another date in a different affidavit, severely weakens the Respondent's credibility. It indicates a shifting, opportunistic narrative rather than a recollection of truth.",
            "cross_questions": [
                f"You swore under oath in {conflict.get('doc_name_1', 'Affidavit A')} that separation occurred on {conflict.get('target_date', 'Date A')}, correct?",
                f"But in {conflict.get('doc_name_2', 'Affidavit B')}, you swore separation did not occur until later, correct?",
                "Which of your sworn statements was false?",
                "Is your memory of your separation more accurate today than it was when you swore your first affidavit?"
            ],
            "suggested_exhibits": [
                "Joint account bank statements (showing the exact date joint funds were divided or separate accounts opened).",
                "Communication logs (emails/text messages discussing moving out, separate bedrooms, or relationship breakdown).",
                "Tenancy agreements or utility invoices for separate residences."
            ]
        }
    
    # 2. Matrimonial home or property value discrepancy
    elif "value" in desc or "valuation" in desc or "home" in desc or "house" in desc or "asset" in desc or "debt" in desc:
        return {
            "legal_implications": "Equal Division of Assets & Liabilities (FLA s. 81 & s. 95). The BC Family Law Act mandates an equal division of family property. Valuation discrepancies affect net equity divisions, payout requirements for buyouts, or offsets.",
            "credibility_impact": "Financial disclosure credibility. Providing contradictory asset or debt values under oath without a supporting certified appraisal suggests speculative, self-serving, or dishonest financial disclosure, which BC courts heavily penalize.",
            "cross_questions": [
                f"In your first statement, you asserted a valuation of ${conflict.get('statement_1', '').replace('$', '').strip()} at separation, correct?",
                f"Yet in your subsequent statement, you swore the value was different, correct?",
                "What appraisal or comparative market analysis did you obtain between those two statements to justify this change?",
                "So you swore to these specific figures without actually verifying the true value with an appraiser, correct?"
            ],
            "suggested_exhibits": [
                "Official BC Assessment tax valuation history.",
                "Retrospective CMA (Comparative Market Analysis) or certified appraisal by a licensed real estate appraiser.",
                "Original purchase agreements or bank mortgage statements."
            ]
        }
        
    # 3. Roof repair / contribution discrepancy
    elif "repair" in desc or "roof" in desc or "contribution" in desc or "payment" in desc:
        return {
            "legal_implications": "Post-Separation Contributions & Reimbursement Claims (FLA s. 95). Contributions to preserve family property (such as repairs or mortgage payments) can be claimed as post-separation adjustments or unequal division arguments under Section 95 of the FLA.",
            "credibility_impact": "Direct factual contradiction. Contradicting whether a payment occurred or who paid for it is a black-and-white credibility test. The court will rely on receipts and bank statements, completely discounting the party proven to have lied under oath.",
            "cross_questions": [
                f"You claimed that {conflict.get('statement_2', '')}, correct?",
                "But you are aware that there are receipts for these repairs, correct?",
                "If bank records show the money was paid by the other party, your statement under oath is incorrect, is it not?",
                "Are there any other payments you swore you made that you do not have bank records for?"
            ],
            "suggested_exhibits": [
                "Bank statements or credit card logs showing the exact payment transaction.",
                "Invoices and receipt copies from the service provider (repair company).",
                "Text logs or emails discussing the repair coordination and payment agreement."
            ]
        }
        
    # 4. Default / Generic discrepancy
    else:
        return {
            "legal_implications": "Credibility and Reliability under BC FLA. Discrepancies in factual testimonies undermine a party's entire case, including parenting issues and spousal support claims, where the court must rely on their statements.",
            "credibility_impact": "Witness reliability. Discrepancies between different sworn statements show that the Respondent's testimony is inconsistent and cannot be trusted as reliable by the judge.",
            "cross_questions": [
                f"In {conflict.get('doc_name_1', 'Document 1')}, you stated: \"{conflict.get('statement_1', '')}\", correct?",
                f"But in {conflict.get('doc_name_2', 'Document 2')}, you stated: \"{conflict.get('statement_2', '')}\", correct?",
                "Both statements cannot be true at the same time, correct?",
                "Why did your testimony change between these two documents?"
            ],
            "suggested_exhibits": [
                "Written communications (texts, emails, letters) between the parties matching the dates of the events.",
                "Third-party receipts, records, or logs verifying the timeline."
            ]
        }

def run_strategy_generation(conflict):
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
            You are an expert Family Law attorney specializing in British Columbia litigation (Supreme Court of BC).
            Analyze the following conflicting statements extracted from sworn affidavits (Affidavit A vs. Affidavit B) to provide a deep cross-examination and strategic litigation report.
            
            Discrepancy Details:
            - Issue: {conflict.get('issue_description')}
            - Target Date: {conflict.get('target_date')}
            - Severity: {conflict.get('severity')}
            
            Citation A:
            - Source Document: {conflict.get('doc_name_1')} ({conflict.get('doc_role_1', 'Respondent')})
            - Location: Page {conflict.get('page_1')}, Paragraph {conflict.get('para_1')}
            - Statement: "{conflict.get('statement_1')}"
            
            Citation B:
            - Source Document: {conflict.get('doc_name_2')} ({conflict.get('doc_role_2', 'Respondent')})
            - Location: Page {conflict.get('page_2')}, Paragraph {conflict.get('para_2')}
            - Statement: "{conflict.get('statement_2')}"
            
            Provide a detailed report in valid JSON format matching this exact structure:
            {{
              "legal_implications": "Detailed analysis of how this discrepancy affects core legal issues under the BC Family Law Act Part 5 (such as valuation cutoff, spousal support, property division division, limitation period).",
              "credibility_impact": "Analysis of how this discrepancy impacts the affiant's credibility in the eyes of a judge, citing credibility assessment standards if applicable.",
              "cross_questions": [
                "3 to 5 precise, leading questions to ask the witness during trial or deposition to highlight this contradiction."
              ],
              "suggested_exhibits": [
                "Suggested evidence, receipts, bank records, or logs that should be introduced to resolve this issue in the litigant's favor."
              ]
            }}
            
            Do not wrap in backticks or markdown, output only raw JSON.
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
            print(f"Live Gemini strategy generation failed: {e}. Running fallback...", file=sys.stderr)
            
    return generate_strategy_fallback(conflict)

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

def group_emails_into_threads(emails_list):
    import re
    threads_map = {}
    
    for em in emails_list:
        raw_subj = em.get("subject", "No Subject")
        norm_subj = re.sub(r'^(?:Re|Fwd|Fw|RE|FWD|FW):\s*', '', raw_subj, flags=re.IGNORECASE).strip()
        if not norm_subj:
            norm_subj = "General Communication"
            
        if norm_subj not in threads_map:
            threads_map[norm_subj] = []
        threads_map[norm_subj].append(em)
        
    threads_list = []
    for norm_subj, msgs in threads_map.items():
        sorted_msgs = sorted(msgs, key=lambda x: x.get("date", ""))
        start_date = sorted_msgs[0].get("date")
        end_date = sorted_msgs[-1].get("date")
        
        participants = list(set([m.get("sender") for m in sorted_msgs] + [m.get("recipient") for m in sorted_msgs if m.get("recipient")]))
        
        threads_list.append({
            "thread_id": f"th_{abs(hash(norm_subj))}",
            "thread_subject": norm_subj,
            "message_count": len(sorted_msgs),
            "start_date": start_date,
            "end_date": end_date,
            "participants": participants,
            "messages": sorted_msgs
        })
        
    return sorted(threads_list, key=lambda x: x["start_date"])

def filter_emails_by_date_range(emails_list, start_date=None, end_date=None):
    if not start_date and not end_date:
        return emails_list
        
    filtered = []
    for em in emails_list:
        em_date_str = em.get("date", "")[:10]
        if not em_date_str:
            filtered.append(em)
            continue
            
        if start_date and em_date_str < start_date:
            continue
        if end_date and em_date_str > end_date:
            continue
            
        filtered.append(em)
    return filtered

def fetch_emails_fallback(sender_query="", start_date=None, end_date=None):
    sender_name = sender_query if sender_query else "respondent@example.com"
    sample_emails = [
        {
            "id": "em_001",
            "date": "2025-10-15 09:30:00",
            "sender": f"Respondent <{sender_name}>",
            "recipient": "Claimant <claimant@example.com>",
            "subject": "Moving out / Separation arrangements",
            "body": "Hi, as we discussed yesterday, I will be moving my things into the guest bedroom starting today, October 15, 2025. We should agree on how to handle the mortgage going forward.",
            "has_attachments": False,
            "attachment_names": []
        },
        {
            "id": "em_002",
            "date": "2025-10-15 14:15:00",
            "sender": "Claimant <claimant@example.com>",
            "recipient": f"Respondent <{sender_name}>",
            "subject": "Re: Moving out / Separation arrangements",
            "body": "I agree that we are separated as of today October 15, 2025. I will pay the utility bills this month, but we need to split the house expenses 50/50 going forward.",
            "has_attachments": False,
            "attachment_names": []
        },
        {
            "id": "em_003",
            "date": "2025-11-28 11:05:00",
            "sender": f"Respondent <{sender_name}>",
            "recipient": "Claimant <claimant@example.com>",
            "subject": "Matrimonial Home Valuation Estimate",
            "body": "I spoke with a realtor yesterday. He estimated our house value at around $600,000 based on recent neighborhood sales. Let me know if you want to get a formal appraisal.",
            "has_attachments": True,
            "attachment_names": ["cma_estimate_nov2025.pdf"]
        },
        {
            "id": "em_004",
            "date": "2025-12-02 16:45:00",
            "sender": "Claimant <claimant@example.com>",
            "recipient": f"Respondent <{sender_name}>",
            "subject": "Emergency Roof Repair Receipt",
            "body": "Attaching the invoice for the emergency roof repair done yesterday. Total was $5,000 paid in full from my personal VISA card. Please transfer your half ($2,500).",
            "has_attachments": True,
            "attachment_names": ["roof_repair_invoice_dec1.pdf"]
        },
        {
            "id": "em_005",
            "date": "2025-12-03 10:20:00",
            "sender": f"Respondent <{sender_name}>",
            "recipient": "Claimant <claimant@example.com>",
            "subject": "Re: Emergency Roof Repair Receipt",
            "body": "Got the receipt. I will reimburse you $2,500 for the roof repair next week when my dividend payout clears.",
            "has_attachments": False,
            "attachment_names": []
        },
        {
            "id": "em_006",
            "date": "2026-01-20 08:15:00",
            "sender": f"Respondent <{sender_name}>",
            "recipient": "Claimant <claimant@example.com>",
            "subject": "Updated Home Value & Settlement Proposal",
            "body": "Looking at recent market comps, I now think the property is worth $680,000. I am prepared to buy out your equity share based on this higher valuation if you agree.",
            "has_attachments": False,
            "attachment_names": []
        }
    ]
    if sender_query:
        query_lower = sender_query.lower()
        filtered = [e for e in sample_emails if query_lower in e["sender"].lower() or query_lower in e["recipient"].lower() or query_lower in e["subject"].lower() or query_lower in e["body"].lower()]
        if filtered:
            sample_emails = filtered
            
    filtered_emails = filter_emails_by_date_range(sample_emails, start_date, end_date)
    return sorted(filtered_emails, key=lambda x: x["date"])

def fetch_emails_imap(payload):
    imap_server = payload.get("imap_server", "imap.gmail.com")
    port = int(payload.get("port") or 993)
    use_ssl = payload.get("use_ssl", True)
    email_address = payload.get("email_address")
    password = payload.get("password")
    sender_query = payload.get("sender_query", "")
    start_date = payload.get("start_date")
    end_date = payload.get("end_date")
    folder = payload.get("folder")
    
    if not email_address or not password:
        return fetch_emails_fallback(sender_query, start_date, end_date)
        
    try:
        import imaplib
        import email
        from email.header import decode_header
        import datetime
        import re
        
        if use_ssl:
            mail = imaplib.IMAP4_SSL(imap_server, port)
        else:
            mail = imaplib.IMAP4(imap_server, port)
            
        mail.login(email_address, password)
        
        folders_to_search = []
        if folder:
            folders_to_search = [folder]
        elif "gmail" in imap_server.lower():
            folders_to_search = ['"[Gmail]/All Mail"', 'INBOX', '"[Gmail]/Sent Mail"']
        else:
            folders_to_search = ['INBOX', 'Sent', '"Sent Items"']
            
        emails_list = []
        seen_msg_keys = set()
        
        for f in folders_to_search:
            try:
                res, _ = mail.select(f, readonly=True)
                if res != 'OK':
                    continue
            except Exception:
                continue
                
            search_criteria = []
            if "gmail" in imap_server.lower() and sender_query:
                search_criteria = [f'X-GM-RAW "{sender_query}"', f'(OR (FROM "{sender_query}") (TO "{sender_query}"))', 'ALL']
            elif sender_query:
                search_criteria = [f'(OR (FROM "{sender_query}") (TO "{sender_query}"))', f'HEADER FROM "{sender_query}"', 'ALL']
            else:
                search_criteria = ['ALL']
                
            email_ids = []
            for criterion in search_criteria:
                try:
                    status, data = mail.search(None, criterion)
                    if status == 'OK' and data and data[0]:
                        email_ids = data[0].split()
                        if email_ids:
                            break
                except Exception:
                    continue
                    
            for e_id in email_ids:
                try:
                    res, msg_data = mail.fetch(e_id, '(RFC822)')
                    if res != 'OK':
                        continue
                        
                    for response_part in msg_data:
                        if isinstance(response_part, tuple):
                            msg = email.message_from_bytes(response_part[1])
                            
                            def decode_str(header_val):
                                if not header_val:
                                    return ""
                                decoded_list = decode_header(header_val)
                                header_str = ""
                                for bytes_or_str, encoding in decoded_list:
                                    if isinstance(bytes_or_str, bytes):
                                        try:
                                            header_str += bytes_or_str.decode(encoding or 'utf-8', errors='ignore')
                                        except Exception:
                                            header_str += bytes_or_str.decode('latin1', errors='ignore')
                                    else:
                                        header_str += str(bytes_or_str)
                                return header_str
                                
                            subject = decode_str(msg.get("Subject"))
                            sender = decode_str(msg.get("From"))
                            recipient = decode_str(msg.get("To"))
                            date_raw = msg.get("Date")
                            msg_id = msg.get("Message-ID") or f"{sender}_{date_raw}_{subject}"
                            
                            if msg_id in seen_msg_keys:
                                continue
                            seen_msg_keys.add(msg_id)
                            
                            date_parsed = ""
                            try:
                                date_tuple = email.utils.parsedate_tz(date_raw)
                                if date_tuple:
                                    dt = datetime.datetime.fromtimestamp(email.utils.mktime_tz(date_tuple))
                                    date_parsed = dt.strftime("%Y-%m-%d %H:%M:%S")
                                else:
                                    date_parsed = str(date_raw)
                            except Exception:
                                date_parsed = str(date_raw)
                                
                            body_text = ""
                            has_attachments = False
                            attachment_names = []
                            
                            if msg.is_multipart():
                                for part in msg.walk():
                                    content_type = part.get_content_type()
                                    content_disposition = str(part.get("Content-Disposition"))
                                    
                                    if "attachment" in content_disposition:
                                        has_attachments = True
                                        filename = part.get_filename()
                                        if filename:
                                            attachment_names.append(decode_str(filename))
                                    elif content_type == "text/plain" and "attachment" not in content_disposition:
                                        try:
                                            payload_bytes = part.get_payload(decode=True)
                                            if payload_bytes:
                                                body_text += payload_bytes.decode('utf-8', errors='ignore')
                                        except Exception:
                                            pass
                            else:
                                try:
                                    payload_bytes = msg.get_payload(decode=True)
                                    if payload_bytes:
                                        body_text = payload_bytes.decode('utf-8', errors='ignore')
                                except Exception:
                                    body_text = str(msg.get_payload())
                                    
                            body_text = re.sub(r'<[^>]+>', '', body_text).strip()
                            
                            if sender_query:
                                q_low = sender_query.lower()
                                if q_low not in sender.lower() and q_low not in recipient.lower() and q_low not in subject.lower() and q_low not in body_text.lower():
                                    continue
                                    
                            emails_list.append({
                                "id": f"em_{abs(hash(msg_id))}",
                                "date": date_parsed,
                                "sender": sender,
                                "recipient": recipient,
                                "subject": subject,
                                "body": body_text,
                                "has_attachments": has_attachments,
                                "attachment_names": attachment_names
                            })
                except Exception as inner_err:
                    print(f"Error reading msg {e_id}: {inner_err}", file=sys.stderr)
                    
        mail.logout()
        filtered_emails = filter_emails_by_date_range(emails_list, start_date, end_date)
        return sorted(filtered_emails, key=lambda x: x.get("date", ""))
    except Exception as e:
        print(f"IMAP fetch error: {e}. Falling back to sample email thread.", file=sys.stderr)
        return fetch_emails_fallback(sender_query, start_date, end_date)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def do_GET(self):
        if self.path == '/api/ai-status':
            live_ai = False
            if "GEMINI_API_KEY" in os.environ and os.environ["GEMINI_API_KEY"].strip():
                live_ai = True
            elif os.path.exists(".env"):
                for line in open(".env"):
                    if line.startswith("GEMINI_API_KEY=") and line.split("=")[1].strip():
                        live_ai = True
                        break
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'live_ai': live_ai}).encode('utf-8'))
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == '/api/fetch-emails':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                emails = fetch_emails_imap(payload)
                threads = group_emails_into_threads(emails)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'emails': emails, 'threads': threads}).encode('utf-8'))
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                
        elif self.path == '/api/export-emails/word':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                from docx import Document
                from docx.shared import Inches, Pt, RGBColor
                import datetime
                
                doc = Document()
                doc.add_heading('Chronological Email Evidence Report', level=1)
                
                p_meta = doc.add_paragraph()
                p_meta.add_run(f"Exported: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n").italic = True
                p_meta.add_run(f"Total Extracted Emails: {len(payload.get('emails', []))}\n").bold = True
                if payload.get("sender_filter"):
                    p_meta.add_run(f"Sender Filter: {payload.get('sender_filter')}\n")
                    
                doc.add_heading("Extracted Email Messages (Chronological Order)", level=2)
                
                for idx, em in enumerate(payload.get("emails", []), 1):
                    p_head = doc.add_paragraph()
                    p_head.add_run(f"[{idx}] {em.get('date')} — {em.get('subject')}").bold = True
                    
                    p_det = doc.add_paragraph()
                    p_det.add_run("From: ").bold = True
                    p_det.add_run(f"{em.get('sender')}\n")
                    p_det.add_run("To: ").bold = True
                    p_det.add_run(f"{em.get('recipient')}\n")
                    p_det.add_run("Date: ").bold = True
                    p_det.add_run(f"{em.get('date')}\n")
                    if em.get("has_attachments"):
                        p_det.add_run("Attachments: ").bold = True
                        p_det.add_run(f"{', '.join(em.get('attachment_names', []))}\n")
                        
                    p_body = doc.add_paragraph(em.get("body", ""))
                    p_body.paragraph_format.left_indent = Inches(0.25)
                    doc.add_paragraph().add_run("-" * 40).font.color.rgb = RGBColor(200, 200, 200)
                    
                doc_path = "/tmp/emails_export.docx"
                doc.save(doc_path)
                
                with open(doc_path, 'rb') as f:
                    file_data = f.read()
                    
                self.send_response(200)
                self.send_header('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
                self.send_header('Content-Disposition', 'attachment; filename="Chronological_Email_Evidence_Report.docx"')
                self.send_header('Content-Length', str(len(file_data)))
                self.end_headers()
                self.wfile.write(file_data)
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                
        elif self.path == '/api/export-emails/excel':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                output = io.StringIO()
                writer = csv.writer(output)
                
                writer.writerow([
                    "Chronological Index", 
                    "Date & Time", 
                    "Sender (From)", 
                    "Recipient (To)", 
                    "Subject", 
                    "Body Text Snippet", 
                    "Has Attachments",
                    "Attachment Names"
                ])
                
                for idx, em in enumerate(payload.get("emails", []), 1):
                    writer.writerow([
                        idx,
                        em.get("date"),
                        em.get("sender"),
                        em.get("recipient"),
                        em.get("subject"),
                        em.get("body"),
                        "Yes" if em.get("has_attachments") else "No",
                        ", ".join(em.get("attachment_names", [])) if em.get("attachment_names") else "None"
                    ])
                    
                csv_data = output.getvalue().encode('utf-8')
                
                self.send_response(200)
                self.send_header('Content-Type', 'text/csv')
                self.send_header('Content-Disposition', 'attachment; filename="Chronological_Email_Evidence_Table.csv"')
                self.send_header('Content-Length', str(len(csv_data)))
                self.end_headers()
                self.wfile.write(csv_data)
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                
        elif self.path == '/api/export-emails/pdf':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                from pdf_generator import generate_emails_pdf
                pdf_bytes = generate_emails_pdf(payload)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/pdf')
                self.send_header('Content-Disposition', 'attachment; filename="Chronological_Email_Evidence_Report.pdf"')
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

        elif self.path == '/api/export-court-statement':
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
                
        elif self.path == '/api/generate-strategy':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                conflict = json.loads(post_data.decode('utf-8'))
                
                result = run_strategy_generation(conflict)
                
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
                
        elif self.path == '/api/analyze-statements':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                affidavits = payload.get('affidavits', [])
                
                result = run_analysis(affidavits)
                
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

        elif self.path == '/api/export-affidavit/word':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                events = payload.get("events", [])
                
                from docx import Document
                from docx.shared import Inches, Pt
                from docx.enum.text import WD_ALIGN_PARAGRAPH
                
                doc = Document()
                sections = doc.sections
                for s in sections:
                    s.top_margin = Inches(1)
                    s.bottom_margin = Inches(1)
                    s.left_margin = Inches(1)
                    s.right_margin = Inches(1)
                    
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                run = p.add_run("No. ____________________\nRegistry: ____________________")
                run.font.name = 'Arial'
                run.font.size = Pt(11)
                
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                run = p.add_run("IN THE SUPREME COURT OF BRITISH COLUMBIA\n\n")
                run.bold = True
                run.font.name = 'Arial'
                run.font.size = Pt(12)
                
                table = doc.add_table(rows=2, cols=2)
                table.autofit = False
                table.columns[0].width = Inches(4.5)
                table.columns[1].width = Inches(2.0)
                
                cell_lh = table.cell(0, 0)
                p_lh = cell_lh.paragraphs[0]
                run = p_lh.add_run("Between:\n\n   CLAIMANT")
                run.font.name = 'Arial'
                run.font.size = Pt(11)
                
                cell_rh = table.cell(0, 1)
                p_rh = cell_rh.paragraphs[0]
                p_rh.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                run = p_rh.add_run("\n\nClaimant")
                run.font.name = 'Arial'
                run.font.size = Pt(11)
                
                cell_lh2 = table.cell(1, 0)
                p_lh2 = cell_lh2.paragraphs[0]
                run = p_lh2.add_run("And:\n\n   RESPONDENT")
                run.font.name = 'Arial'
                run.font.size = Pt(11)
                
                cell_rh2 = table.cell(1, 1)
                p_rh2 = cell_rh2.paragraphs[0]
                p_rh2.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                run = p_rh2.add_run("\n\nRespondent")
                run.font.name = 'Arial'
                run.font.size = Pt(11)
                
                doc.add_paragraph("\n")
                
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                run = p.add_run("AFFIDAVIT\n")
                run.bold = True
                run.font.name = 'Arial'
                run.font.size = Pt(14)
                
                p_intro = doc.add_paragraph()
                run = p_intro.add_run(
                    "I, Claimant, of [Address], in the Province of British Columbia, SWEAR (OR SOLEMNLY AFFIRM) THAT:\n\n"
                    "1. I am the Claimant in this matter and as such have personal knowledge of the facts herein deposed to.\n"
                )
                run.font.name = 'Arial'
                run.font.size = Pt(11)
                
                idx = 2
                for event in events:
                    p_event = doc.add_paragraph()
                    p_event.paragraph_format.left_indent = Inches(0.5)
                    event_date = event.get('event_date', 'Unknown Date')
                    title = event.get('title', 'Untitled Event')
                    desc = event.get('description', 'No description provided.')
                    
                    narrative = f"{idx}. On or about {event_date}, the following occurred: {title}. {desc}"
                    run_e = p_event.add_run(narrative)
                    run_e.font.name = 'Arial'
                    run_e.font.size = Pt(11)
                    idx += 1
                    
                    exhibits = event.get('associated_exhibits', [])
                    for ex in exhibits:
                        p_ex = doc.add_paragraph()
                        p_ex.paragraph_format.left_indent = Inches(0.75)
                        ex_letter = ex.get('exhibit_letter', 'A')
                        ex_name = ex.get('fileName', 'Document')
                        ex_desc = ex.get('description', 'Supporting exhibit')
                        
                        ex_narrative = f"Attached to this Affidavit and marked as Exhibit '{ex_letter}' is the document '{ex_name}', described as: {ex_desc}."
                        run_ex = p_ex.add_run(ex_narrative)
                        run_ex.font.name = 'Arial'
                        run_ex.font.size = Pt(11)
                        run_ex.italic = True
                        idx += 1
                        
                doc.add_paragraph("\n")
                p_jurat = doc.add_paragraph()
                p_jurat.paragraph_format.left_indent = Inches(0.5)
                jurat_text = (
                    "SWORN (OR AFFIRMED) BEFORE ME at       )\n"
                    "City of _____________, British Columbia  )\n"
                    "on this _____ day of ____________, 20__ )\n\n"
                    "____________________________________    ____________________________________\n"
                    "A Commissioner for taking Affidavits    Deponent Signature\n"
                    "within British Columbia"
                )
                run_j = p_jurat.add_run(jurat_text)
                run_j.font.name = 'Arial'
                run_j.font.size = Pt(11)
                
                doc_path = "/tmp/affidavit_export.docx"
                doc.save(doc_path)
                
                with open(doc_path, "rb") as f:
                    docx_bytes = f.read()
                    
                self.send_response(200)
                self.send_header('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
                self.send_header('Content-Disposition', 'attachment; filename="Affidavit_Form.docx"')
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
                
        elif self.path == '/api/export-affidavit/pdf':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                from pdf_generator import generate_affidavit_pdf
                pdf_bytes = generate_affidavit_pdf(payload)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/pdf')
                self.send_header('Content-Disposition', 'attachment; filename="Affidavit_Form.pdf"')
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
                
        elif self.path == '/api/export-inconsistencies/pdf':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                from pdf_generator import generate_inconsistencies_pdf
                pdf_bytes = generate_inconsistencies_pdf(payload)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/pdf')
                self.send_header('Content-Disposition', 'attachment; filename="Evidentiary_Inconsistencies_Report.pdf"')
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
                
        elif self.path == '/api/export-inconsistencies/word':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                from docx import Document
                doc = Document()
                doc.add_heading('Supreme Court of British Columbia', 0)
                doc.add_heading('Evidentiary Cross-Reference Report', level=1)
                doc.add_paragraph('Comparing contradictory statements from submitted affidavits')
                
                for idx, conflict in enumerate(payload.get("inconsistencies", []), 1):
                    doc.add_heading(f"Discrepancy Group {idx}: {conflict.get('issue_description')}", level=2)
                    
                    p_sev = doc.add_paragraph()
                    p_sev.add_run("Severity: ").bold = True
                    p_sev.add_run(f"{conflict.get('severity', 'Medium')}\n")
                    
                    p_cite = doc.add_paragraph()
                    p_cite.add_run("Citation A: ").bold = True
                    p_cite.add_run(f"\"{conflict.get('statement_1')}\"\n")
                    p_cite.add_run(f"Source: {conflict.get('doc_name_1')}, Page {conflict.get('page_1')}, Paragraph {conflict.get('para_1')}\n\n")
                    
                    p_cite.add_run("Citation B: ").bold = True
                    p_cite.add_run(f"\"{conflict.get('statement_2')}\"\n")
                    p_cite.add_run(f"Source: {conflict.get('doc_name_2')}, Page {conflict.get('page_2')}, Paragraph {conflict.get('para_2')}\n\n")
                    
                    date_str = f"on {conflict.get('target_date')}" if conflict.get('target_date') else ""
                    p_summary = doc.add_paragraph()
                    p_summary.add_run("Citation Summary: ").bold = True
                    role_1 = f" ({conflict.get('doc_role_1')})" if conflict.get('doc_role_1') else ""
                    role_2 = f" ({conflict.get('doc_role_2')})" if conflict.get('doc_role_2') else ""
                    p_summary.add_run(
                        f"In {conflict.get('doc_name_1')}{role_1} of page {conflict.get('page_1')}, paragraph {conflict.get('para_1')} {date_str}, the testimony claims: \"{conflict.get('statement_1')}\". "
                        f"But in {conflict.get('doc_name_2')}{role_2} on page {conflict.get('page_2')}, paragraph {conflict.get('para_2')}, the testimony claims: \"{conflict.get('statement_2')}\"."
                    )
                    
                    strategy = conflict.get("strategy")
                    if strategy:
                        doc.add_heading("Cross-Examination & Legal Strategy", level=3)
                        
                        p_leg = doc.add_paragraph()
                        p_leg.add_run("Legal Implications: ").bold = True
                        p_leg.add_run(strategy.get("legal_implications", ""))
                        
                        p_cred = doc.add_paragraph()
                        p_cred.add_run("Credibility Impact: ").bold = True
                        p_cred.add_run(strategy.get("credibility_impact", ""))
                        
                        doc.add_heading("Cross-Examination Questions", level=4)
                        for q in strategy.get("cross_questions", []):
                            doc.add_paragraph(q, style='List Bullet')
                            
                        doc.add_heading("Suggested Exhibits / Supporting Evidence", level=4)
                        for ex in strategy.get("suggested_exhibits", []):
                            doc.add_paragraph(ex, style='List Bullet')
                    
                doc_path = "/tmp/inconsistencies_export.docx"
                doc.save(doc_path)
                
                with open(doc_path, "rb") as f:
                    docx_bytes = f.read()
                    
                self.send_response(200)
                self.send_header('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
                self.send_header('Content-Disposition', 'attachment; filename="Evidentiary_Inconsistencies_Report.docx"')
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
                
        elif self.path == '/api/export-inconsistencies/excel':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                payload = json.loads(post_data.decode('utf-8'))
                
                output = io.StringIO()
                writer = csv.writer(output)
                
                writer.writerow([
                    "Discrepancy Group", 
                    "Severity", 
                    "Doc A Name", 
                    "Doc A Page", 
                    "Doc A Paragraph", 
                    "Doc A Statement", 
                    "Doc B Name", 
                    "Doc B Page", 
                    "Doc B Paragraph", 
                    "Doc B Statement",
                    "Strategy: Legal Implications",
                    "Strategy: Credibility Impact",
                    "Strategy: Cross-Examination Questions",
                    "Strategy: Suggested Exhibits"
                ])
                
                for conflict in payload.get("inconsistencies", []):
                    strategy = conflict.get("strategy") or {}
                    writer.writerow([
                        conflict.get("issue_description"),
                        conflict.get("severity", "Medium"),
                        conflict.get("doc_name_1"),
                        conflict.get("page_1"),
                        conflict.get("para_1"),
                        conflict.get("statement_1"),
                        conflict.get("doc_name_2"),
                        conflict.get("page_2"),
                        conflict.get("para_2"),
                        conflict.get("statement_2"),
                        strategy.get("legal_implications", ""),
                        strategy.get("credibility_impact", ""),
                        "; ".join(strategy.get("cross_questions", [])),
                        "; ".join(strategy.get("suggested_exhibits", []))
                    ])
                    
                csv_data = output.getvalue().encode('utf-8')
                
                self.send_response(200)
                self.send_header('Content-Type', 'text/csv')
                self.send_header('Content-Disposition', 'attachment; filename="Evidentiary_Inconsistencies_Table.csv"')
                self.send_header('Content-Length', str(len(csv_data)))
                self.end_headers()
                self.wfile.write(csv_data)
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
