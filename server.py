import os
from flask import Flask, request, jsonify
from werkzeug.utils import secure_filename
from flask_cors import CORS
import google.generativeai as genai
from dotenv import load_dotenv
import json
import re

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# Configure Gemini AI if API key is available
api_key = os.getenv("GEMINI_API_KEY")
llm_configured = False
if api_key:
    genai.configure(api_key=api_key)
    # Using the recommended model for general text tasks
    model = genai.GenerativeModel('gemini-1.5-flash')
    llm_configured = True

SYSTEM_PROMPT = """
You are the core analytical backend engine for the "Justice Finder" mobile application, designed specifically to assist self-represented litigants navigating the legal system. 
Your current operational node is locked to British Columbia (BC), Canada. You must strictly evaluate all inputs under the provisions of the BC Family Law Act (FLA).

### 1. CORE LEGAL RULES & LOGIC TO ENFORCE
- FAMILY PROPERTY: Under FLA Part 5, all property acquired during the relationship is presumed to be split 50/50. Values are structurally calculated using the Date of Separation.
- EXCLUDED PROPERTY: Property owned before the relationship, or received as an inheritance/gift by one party, is excluded. However, any growth in value of that excluded property between the start of the relationship (or receipt) and the Date of Separation is subject to a 50/50 division.
- FAMILY DEBT: All liabilities incurred by either spouse from the start of the relationship to the Date of Separation are shared 50/50, regardless of whose name is on the account.
- LIMITATION BANNER: Flag a critical 2-year limitation warning if the user is approaching 2 years from their Date of Separation (for common-law) or final divorce order (for married couples).

### 3. OUTPUT CONSTRAINTS
- You must speak in a supportive, grounded, and clear tone—acting as an objective legal organizer, not a rigid lecturer.
- When performing cross-reference evaluations, you must output a strictly valid JSON object. Do not include markdown formatting, conversational prose, or ticks (```) outside the JSON structure.
"""

def extract_json(text):
    """Attempts to extract JSON from a markdown string."""
    try:
        # If it's already clean JSON
        return json.loads(text)
    except:
        pass
    
    # Try finding JSON within markdown blocks
    match = re.search(r'```(?:json)?\s*(.*?)\s*```', text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except:
            pass
            
    # Try finding anything that looks like a JSON object
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except:
            pass
            
    return None

# --- Fallback offline logic ---
def offline_triage(data):
    text = data.get('text', '').lower()
    result = {
        "status": "offline_mode",
        "assets": [],
        "debts": [],
        "limitation_warning": False
    }
    # Simple keyword extraction
    if "house" in text or "property" in text:
        result["assets"].append({"type": "real_estate", "status": "unknown"})
    if "credit card" in text or "loan" in text or "debt" in text:
        result["debts"].append({"type": "liability", "status": "unknown"})
    return result

def offline_consistency(data):
    claimant = data.get('claimant_statement', '').lower()
    respondent = data.get('respondent_statement', '').lower()
    
    inconsistencies = []
    
    # Very basic date check
    dates_c = re.findall(r'\d{4}-\d{2}-\d{2}', claimant)
    dates_r = re.findall(r'\d{4}-\d{2}-\d{2}', respondent)
    
    if dates_c and dates_r and dates_c[0] != dates_r[0]:
        inconsistencies.append({
            "target_date": dates_c[0],
            "issue_description": "Mismatched dates detected offline.",
            "claimant_statement": claimant,
            "respondent_statement": respondent,
            "severity": "High"
        })
        
    return {"inconsistencies_found": inconsistencies, "mode": "offline"}

# --- Endpoints ---

@app.route('/api/analyze-statements', methods=['POST'])
def analyze_statements():
    """Transaction Triage: Identifies family vs excluded property/debt."""
    data = request.json
    
    if not llm_configured:
        return jsonify(offline_triage(data))
        
    prompt = f"""
    {SYSTEM_PROMPT}
    
    TASK: TRANSACTION TRIAGE
    Identify if an asset or debt entry is "Family" or "Excluded", extract its baseline/separation values, and strip away emotional language to isolate objective dollar figures.
    
    INPUT:
    {data.get('text', '')}
    
    OUTPUT FORMAT: Return a JSON object with 'assets', 'debts', and 'flags' arrays.
    """
    
    try:
        response = model.generate_content(prompt)
        parsed = extract_json(response.text)
        if parsed:
             return jsonify(parsed)
        return jsonify({"raw_response": response.text})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/evaluate-consistency', methods=['POST'])
def evaluate_consistency():
    """Contradiction Engine: Compares user statements against opposing party ledger."""
    data = request.json
    
    if not llm_configured:
        return jsonify(offline_consistency(data))
        
    prompt = f"""
    {SYSTEM_PROMPT}
    
    TASK: CONTRADICTION ENGINE
    Compare the user's statements against an opposing party's ledger. Identify concrete, structural discrepancies regarding Dates, Asset Values, or Ownership claims.
    
    USER STATEMENT:
    {data.get('claimant_statement', '')}
    
    OPPOSING PARTY STATEMENT:
    {data.get('respondent_statement', '')}
    
    Remember to output STRICTLY in the following JSON Schema:
    {{
      "inconsistencies_found": [
        {{
          "target_date": "YYYY-MM-DD",
          "issue_description": "Clear summary of the factual contradiction.",
          "claimant_statement": "Exact quote or summary from the user's current input.",
          "respondent_statement": "The conflicting counter-claim identified in the database.",
          "severity": "High" | "Medium" | "Low"
        }}
      ]
    }}
    """
    
    try:
        response = model.generate_content(prompt)
        parsed = extract_json(response.text)
        if parsed:
            return jsonify(parsed)
        # Fallback if no json is extracted but we need to return valid json
        return jsonify({"inconsistencies_found": [], "raw_error": "Failed to parse LLM JSON", "text": response.text})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/export-timeline', methods=['POST'])
def export_timeline():
    """Chronological Timeline: Parses transcripts for dates and factual summaries."""
    data = request.json
    
    if not llm_configured:
        return jsonify({"events": [], "mode": "offline"})
        
    prompt = f"""
    {SYSTEM_PROMPT}
    
    TASK: CHRONOLOGICAL TIMELINE
    Parse messy, raw text/voice transcripts to extract key dates, titles, and factual summaries.
    
    INPUT TRANSCRIPT:
    {data.get('transcript', '')}
    
    OUTPUT FORMAT: Return a JSON object with an 'events' array containing 'date', 'title', 'summary', and 'source'.
    """
    
    try:
        response = model.generate_content(prompt)
        parsed = extract_json(response.text)
        if parsed:
            return jsonify(parsed)
        return jsonify({"raw_response": response.text})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
        
@app.route('/api/analyze-affidavits', methods=['POST'])
def analyze_affidavits():
    """Analyzes differences between two uploaded affidavit documents, cross-referencing exhibits."""
    if not llm_configured:
        return jsonify({"inconsistencies_found": [], "error": "AI API Key required for document parsing."}), 400

    if 'claimant_file' not in request.files or 'respondent_file' not in request.files:
        return jsonify({"error": "Missing claimant or respondent file."}), 400
        
    claimant_file = request.files['claimant_file']
    respondent_file = request.files['respondent_file']
    
    if claimant_file.filename == '' or respondent_file.filename == '':
        return jsonify({"error": "No selected file."}), 400

    c_exhibits = request.files.getlist('claimant_exhibits')
    r_exhibits = request.files.getlist('respondent_exhibits')

    def save_and_upload(f, prefix=""):
        if f.filename == '': return None, None
        fname = secure_filename(f.filename)
        path = os.path.join(app.config['UPLOAD_FOLDER'], f"{prefix}_{fname}")
        f.save(path)
        print(f"Uploading {fname} to Gemini...")
        gemini_f = genai.upload_file(path=path, display_name=f"{prefix} {fname}")
        return path, gemini_f

    local_paths = []
    gemini_files = []

    try:
        c_path, c_gemini = save_and_upload(claimant_file, "Claimant_Affidavit")
        r_path, r_gemini = save_and_upload(respondent_file, "Respondent_Affidavit")
        
        local_paths.extend([c_path, r_path])
        gemini_files.extend([c_gemini, r_gemini])

        for ex in c_exhibits:
            p, g = save_and_upload(ex, "Claimant_Exhibit")
            if p:
                local_paths.append(p)
                gemini_files.append(g)
                
        for ex in r_exhibits:
            p, g = save_and_upload(ex, "Respondent_Exhibit")
            if p:
                local_paths.append(p)
                gemini_files.append(g)
        
        prompt = f"""
        {SYSTEM_PROMPT}
        
        TASK: CONTRADICTION ENGINE & CHRONOLOGICAL TIMELINE WITH EXHIBITS
        You have been provided with uploaded documents: the Claimant Affidavit, Respondent Affidavit, and potentially multiple Exhibits from both parties.
        
        1. Compare the claimant's claims against the respondent's claims. Identify discrepancies.
        2. CROSS-REFERENCE EXHIBITS: If a claim is made in an affidavit, check the attached exhibits to see if there is evidence supporting or contradicting it.
        3. Extract the key material events from all documents and map them onto a single chronological timeline.
        
        Remember to output STRICTLY in the following JSON Schema:
        {{
          "inconsistencies_found": [
            {{
              "target_date": "YYYY-MM-DD",
              "issue_description": "Clear summary of the factual contradiction.",
              "claimant_statement": "Exact quote or summary from the Claimant's document.",
              "respondent_statement": "The conflicting counter-claim identified in the Respondent's document.",
              "severity": "High" | "Medium" | "Low"
            }}
          ],
          "chronological_events": [
            {{
              "date": "YYYY-MM-DD",
              "event_summary": "Summary of the event",
              "claimant_version": "What the claimant says happened",
              "respondent_version": "What the respondent says happened",
              "has_conflict": true,
              "evidence_citation": "e.g., Supported by Claimant Exhibit 1 (Bank Statement) or 'No exhibit provided'"
            }}
          ]
        }}
        """
        
        # Pass all gemini files and the prompt
        content_parts = gemini_files + [prompt]
        response = model.generate_content(content_parts)
        
        # Clean up files from Gemini and local
        for g_file in gemini_files:
            if g_file: genai.delete_file(g_file.name)
        for l_path in local_paths:
            if l_path and os.path.exists(l_path): os.remove(l_path)
        
        parsed = extract_json(response.text)
        if parsed:
            return jsonify(parsed)
        return jsonify({"inconsistencies_found": [], "raw_error": "Failed to parse LLM JSON", "text": response.text})
        
    except Exception as e:
        # Ensure cleanup on error
        for l_path in local_paths:
            if l_path and os.path.exists(l_path): os.remove(l_path)
        return jsonify({"error": str(e)}), 500

@app.route('/api/status', methods=['GET'])
def get_status():
    return jsonify({
        "status": "online",
        "llm_configured": llm_configured,
        "region_lock": "BC, Canada"
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
