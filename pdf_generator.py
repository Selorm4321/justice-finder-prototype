import os
import sys

def generate_pdf(payload):
    # 1. Try generating with WeasyPrint if available
    try:
        import weasyprint
        print("Using WeasyPrint library to compile HTML to PDF...", file=sys.stderr)
        return generate_with_weasyprint(payload)
    except Exception as e:
        print(f"WeasyPrint failed or not fully installed: {e}. Falling back to FPDF2...", file=sys.stderr)
        return generate_with_fpdf(payload)

def generate_with_weasyprint(payload):
    import weasyprint
    
    meta = payload.get('meta', {})
    assets = payload.get('assets', [])
    debts = payload.get('debts', [])
    
    # Render calculations
    total_excluded = 0.0
    total_family_assets = 0.0
    for asset in assets:
        baseline = float(asset.get('baseline_value') or 0)
        separation = float(asset.get('separation_value') or 0)
        current = float(asset.get('current_value') or 0)
        
        if asset.get('is_pre_relationship_or_gift'):
            growth = separation - baseline
            divisible = max(0.0, growth)
            total_excluded += baseline
            total_family_assets += divisible
        else:
            divisible = separation
            total_family_assets += divisible
            
    total_family_debts = 0.0
    for debt in debts:
        separation_bal = float(debt.get('separation_balance') or 0)
        total_family_debts += separation_bal
        
    net_family_property = total_family_assets - total_family_debts
    equal_share = net_family_property / 2.0
    
    def format_curr(val):
        is_neg = val < 0
        abs_val = abs(val)
        return f"{'-' if is_neg else ''}${abs_val:,.2f}"
        
    # Build HTML string
    assets_rows = ""
    for a in assets:
        classification = "Excluded Property" if a.get('is_pre_relationship_or_gift') else "Family Property"
        baseline_val = format_curr(float(a.get('baseline_value') or 0)) if a.get('is_pre_relationship_or_gift') else "—"
        
        # Calculate divisible
        sep = float(a.get('separation_value') or 0)
        base = float(a.get('baseline_value') or 0)
        curr = float(a.get('current_value') or 0)
        div = max(0.0, sep - base) if a.get('is_pre_relationship_or_gift') else sep
        
        assets_rows += f"""
        <tr>
            <td><strong>{a.get('asset_name')}</strong><br><small>{a.get('asset_type')}</small></td>
            <td>{classification}</td>
            <td class="text-right">{format_curr(curr)}</td>
            <td class="text-right">{format_curr(sep)}</td>
            <td class="text-right">{baseline_val}</td>
            <td class="text-right font-bold">{format_curr(div)}</td>
        </tr>
        """
        
    if not assets:
        assets_rows = '<tr><td colspan="6" class="text-center text-muted">No assets logged.</td></tr>'
        
    debts_rows = ""
    for d in debts:
        debts_rows += f"""
        <tr>
            <td><strong>{d.get('creditor_name')}</strong><br><small>{d.get('debt_type')}</small></td>
            <td>{d.get('account_holder')}</td>
            <td class="text-right">{format_curr(float(d.get('separation_balance') or 0))}</td>
            <td class="text-right">{format_curr(float(d.get('current_balance') or 0))}</td>
            <td class="text-right font-bold">{format_curr(float(d.get('separation_balance') or 0))}</td>
        </tr>
        """
        
    if not debts:
        debts_rows = '<tr><td colspan="5" class="text-center text-muted">No family debts logged.</td></tr>'
        
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Court Property Statement</title>
        <style>
            @page {{
                size: letter;
                margin: 0.8in;
                @bottom-right {{
                    content: "Page " counter(page) " of " counter(pages);
                    font-size: 9pt;
                    color: #718096;
                }}
                @bottom-left {{
                    content: "BC FLA Court Property Statement";
                    font-size: 9pt;
                    color: #718096;
                }}
            }}
            body {{
                font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                color: #2d3748;
                line-height: 1.5;
                font-size: 10pt;
            }}
            .header-table {{
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 25px;
            }}
            .header-table td {{
                vertical-align: top;
            }}
            .court-title {{
                font-size: 16pt;
                font-weight: bold;
                text-transform: uppercase;
                margin-bottom: 5px;
                color: #1a365d;
                border-bottom: 2px solid #2b6cb0;
                padding-bottom: 8px;
            }}
            .case-meta {{
                margin-bottom: 20px;
                background-color: #f7fafc;
                border: 1px solid #e2e8f0;
                padding: 15px;
                border-radius: 6px;
            }}
            .case-meta table {{
                width: 100%;
            }}
            .case-meta td {{
                padding: 4px 8px;
            }}
            .section-title {{
                font-size: 12pt;
                font-weight: bold;
                margin-top: 25px;
                margin-bottom: 10px;
                color: #2b6cb0;
                text-transform: uppercase;
                border-bottom: 1px solid #e2e8f0;
                padding-bottom: 4px;
            }}
            table.data-table {{
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 15px;
            }}
            table.data-table th {{
                background-color: #ebf8ff;
                color: #2b6cb0;
                font-weight: bold;
                text-align: left;
                padding: 8px;
                font-size: 9pt;
                border-bottom: 2px solid #bee3f8;
            }}
            table.data-table td {{
                padding: 8px;
                border-bottom: 1px solid #e2e8f0;
                font-size: 9pt;
            }}
            .text-right {{
                text-align: right;
            }}
            .text-center {{
                text-align: center;
            }}
            .text-muted {{
                color: #a0aec0;
            }}
            .font-bold {{
                font-weight: bold;
            }}
            .summary-card {{
                margin-top: 30px;
                border: 2px solid #2b6cb0;
                border-radius: 8px;
                padding: 15px;
                background-color: #ebf8ff;
            }}
            .summary-title {{
                font-size: 13pt;
                font-weight: bold;
                color: #2b6cb0;
                margin-bottom: 10px;
                text-align: center;
            }}
            .summary-grid {{
                width: 100%;
            }}
            .summary-grid td {{
                padding: 6px 12px;
                font-size: 10pt;
            }}
            .summary-highlight {{
                font-size: 12pt;
                font-weight: bold;
                color: #1a365d;
                border-top: 1px solid #bee3f8;
                padding-top: 10px !important;
            }}
        </style>
    </head>
    <body>
        <div class="court-title">Property Division Statement</div>
        <div style="font-size: 9pt; color: #718096; margin-bottom: 15px;">Prepared under the British Columbia Family Law Act [SBC 2011] c. 25</div>
        
        <div class="case-meta">
            <table>
                <tr>
                    <td width="20%"><strong>Claimant:</strong></td>
                    <td width="30%">{meta.get('claimant_name', 'Jane Doe')}</td>
                    <td width="20%"><strong>Registry:</strong></td>
                    <td width="30%">{meta.get('registry_name', 'Vancouver Registry')}</td>
                </tr>
                <tr>
                    <td><strong>Respondent:</strong></td>
                    <td>{meta.get('respondent_name', 'John Doe')}</td>
                    <td><strong>Separation Date:</strong></td>
                    <td>{meta.get('separation_date', 'Not Provided')}</td>
                </tr>
            </table>
        </div>

        <div class="section-title">1. Real & Personal Property Assets</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th width="30%">Asset Name / Category</th>
                    <th width="20%">Classification</th>
                    <th width="12%" class="text-right">Current Value</th>
                    <th width="12%" class="text-right">Separation Value</th>
                    <th width="12%" class="text-right">Excluded Base</th>
                    <th width="14%" class="text-right">Divisible Amount</th>
                </tr>
            </thead>
            <tbody>
                {assets_rows}
            </tbody>
        </table>

        <div class="section-title">2. Liabilities & Family Debts</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th width="35%">Creditor Name / Type</th>
                    <th width="20%">Name on Account</th>
                    <th width="15%" class="text-right">Separation Balance</th>
                    <th width="15%" class="text-right">Current Balance</th>
                    <th width="15%" class="text-right">Divisible Debt</th>
                </tr>
            </thead>
            <tbody>
                {debts_rows}
            </tbody>
        </table>

        <div class="summary-card">
            <div class="summary-title">Summary of Division Calculations</div>
            <table class="summary-grid">
                <tr>
                    <td>Protected Excluded Value (Kept 100% by claimant):</td>
                    <td class="text-right font-bold">{format_curr(total_excluded)}</td>
                </tr>
                <tr>
                    <td>Total Divisible Family Assets:</td>
                    <td class="text-right font-bold">{format_curr(total_family_assets)}</td>
                </tr>
                <tr>
                    <td>Total Divisible Family Debts (Separation Date values):</td>
                    <td class="text-right font-bold" style="color: #c53030;">-{format_curr(total_family_debts)}</td>
                </tr>
                <tr class="summary-highlight">
                    <td>Net Divisible Family Property (Assets less Debts):</td>
                    <td class="text-right">{format_curr(net_family_property)}</td>
                </tr>
                <tr class="summary-highlight" style="font-size: 13pt; color: #2b6cb0;">
                    <td>Presumed 50/50 Individual Net Share:</td>
                    <td class="text-right">{format_curr(equal_share)}</td>
                </tr>
            </table>
        </div>
        
        <div style="margin-top: 40px; font-size: 8pt; color: #718096; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 10px;">
            This statement provides a mathematical model for property splitting based on British Columbia Family Law Act rules. It does not constitute formal legal advice.
        </div>
    </body>
    </html>
    """
    return weasyprint.HTML(string=html_content).write_pdf()

def generate_with_fpdf(payload):
    from fpdf import FPDF
    
    meta = payload.get('meta', {})
    assets = payload.get('assets', [])
    debts = payload.get('debts', [])
    
    # Render calculations
    total_excluded = 0.0
    total_family_assets = 0.0
    for asset in assets:
        baseline = float(asset.get('baseline_value') or 0)
        separation = float(asset.get('separation_value') or 0)
        current = float(asset.get('current_value') or 0)
        
        if asset.get('is_pre_relationship_or_gift'):
            growth = separation - baseline
            divisible = max(0.0, growth)
            total_excluded += baseline
            total_family_assets += divisible
        else:
            divisible = separation
            total_family_assets += divisible
            
    total_family_debts = 0.0
    for debt in debts:
        separation_bal = float(debt.get('separation_balance') or 0)
        total_family_debts += separation_bal
        
    net_family_property = total_family_assets - total_family_debts
    equal_share = net_family_property / 2.0
    
    def format_curr(val):
        is_neg = val < 0
        abs_val = abs(val)
        return f"{'-' if is_neg else ''}${abs_val:,.2f}"
        
    class PDF(FPDF):
        def header(self):
            self.set_font('Helvetica', 'B', 14)
            self.set_text_color(26, 54, 93)
            self.cell(0, 10, 'PROPERTY & DEBT DIVISION STATEMENT', ln=True)
            self.set_font('Helvetica', 'I', 8.5)
            self.set_text_color(113, 128, 150)
            self.cell(0, 5, 'Prepared under the British Columbia Family Law Act [SBC 2011] c. 25', ln=True)
            self.ln(4)
            
        def footer(self):
            self.set_y(-15)
            self.set_x(10)
            self.set_font('Helvetica', 'I', 8)
            self.set_text_color(113, 128, 150)
            self.cell(0, 10, f'Page {self.page_no()}/{{nb}} | BC FLA Court Property Statement', align='C')
            
    pdf = PDF()
    pdf.alias_nb_pages()
    pdf.add_page()
    
    # 1. Metadata Block Box
    pdf.set_fill_color(247, 250, 252)
    pdf.set_draw_color(226, 232, 240)
    pdf.rect(10, pdf.get_y(), 190, 26, 'FD')
    
    pdf.set_font('Helvetica', 'B', 9.5)
    pdf.set_text_color(45, 55, 72)
    
    pdf.set_xy(12, pdf.get_y() + 2)
    pdf.cell(28, 5, 'Claimant:')
    pdf.set_font('Helvetica', '', 9.5)
    pdf.cell(67, 5, str(meta.get('claimant_name', 'Jane Doe')))
    
    pdf.set_font('Helvetica', 'B', 9.5)
    pdf.cell(30, 5, 'Registry:')
    pdf.set_font('Helvetica', '', 9.5)
    pdf.cell(65, 5, str(meta.get('registry_name', 'Vancouver Registry')), ln=True)
    
    pdf.set_xy(12, pdf.get_y() + 1)
    pdf.set_font('Helvetica', 'B', 9.5)
    pdf.cell(28, 5, 'Respondent:')
    pdf.set_font('Helvetica', '', 9.5)
    pdf.cell(67, 5, str(meta.get('respondent_name', 'John Doe')))
    
    pdf.set_font('Helvetica', 'B', 9.5)
    pdf.cell(30, 5, 'Separation Date:')
    pdf.set_font('Helvetica', '', 9.5)
    pdf.cell(65, 5, str(meta.get('separation_date', 'Not Provided')), ln=True)
    pdf.ln(12)
    
    # 2. Assets Table
    pdf.set_font('Helvetica', 'B', 11)
    pdf.set_text_color(43, 108, 176)
    pdf.cell(0, 7, '1. Real & Personal Property Assets', ln=True)
    pdf.set_draw_color(226, 232, 240)
    pdf.line(10, pdf.get_y(), 200, pdf.get_y())
    pdf.ln(2)
    
    # Table Header
    pdf.set_font('Helvetica', 'B', 8)
    pdf.set_fill_color(235, 248, 255)
    pdf.set_text_color(43, 108, 176)
    pdf.cell(48, 6.5, 'Asset Name / Category', 1, 0, 'L', True)
    pdf.cell(34, 6.5, 'Classification', 1, 0, 'L', True)
    pdf.cell(27, 6.5, 'Current Value', 1, 0, 'R', True)
    pdf.cell(27, 6.5, 'Separation Value', 1, 0, 'R', True)
    pdf.cell(27, 6.5, 'Excluded Base', 1, 0, 'R', True)
    pdf.cell(27, 6.5, 'Divisible Amt', 1, 1, 'R', True)
    
    pdf.set_font('Helvetica', '', 8)
    pdf.set_text_color(45, 55, 72)
    
    for a in assets:
        classification = "Excluded Property" if a.get('is_pre_relationship_or_gift') else "Family Property"
        
        base_val = float(a.get('baseline_value') or 0)
        sep_val = float(a.get('separation_value') or 0)
        curr_val = float(a.get('current_value') or 0)
        divisible = max(0.0, sep_val - base_val) if a.get('is_pre_relationship_or_gift') else sep_val
        
        excluded_str = format_curr(base_val) if a.get('is_pre_relationship_or_gift') else "-"
        
        pdf.cell(48, 6.5, str(a.get('asset_name')), 1, 0, 'L')
        pdf.cell(34, 6.5, classification, 1, 0, 'L')
        pdf.cell(27, 6.5, format_curr(curr_val), 1, 0, 'R')
        pdf.cell(27, 6.5, format_curr(sep_val), 1, 0, 'R')
        pdf.cell(27, 6.5, excluded_str, 1, 0, 'R')
        pdf.set_font('Helvetica', 'B', 8)
        pdf.cell(27, 6.5, format_curr(divisible), 1, 1, 'R')
        pdf.set_font('Helvetica', '', 8)
        
    if not assets:
        pdf.cell(190, 6.5, 'No assets logged.', 1, 1, 'C')
        
    pdf.ln(8)
    
    # 3. Debts Table
    pdf.set_font('Helvetica', 'B', 11)
    pdf.set_text_color(43, 108, 176)
    pdf.cell(0, 7, '2. Liabilities & Family Debts', ln=True)
    pdf.line(10, pdf.get_y(), 200, pdf.get_y())
    pdf.ln(2)
    
    pdf.set_font('Helvetica', 'B', 8)
    pdf.set_fill_color(235, 248, 255)
    pdf.set_text_color(43, 108, 176)
    pdf.cell(52, 6.5, 'Creditor Name / Type', 1, 0, 'L', True)
    pdf.cell(34, 6.5, 'Name on Account', 1, 0, 'L', True)
    pdf.cell(34, 6.5, 'Separation Balance', 1, 0, 'R', True)
    pdf.cell(34, 6.5, 'Current Balance', 1, 0, 'R', True)
    pdf.cell(36, 6.5, 'Divisible Debt', 1, 1, 'R', True)
    
    pdf.set_font('Helvetica', '', 8)
    pdf.set_text_color(45, 55, 72)
    
    for d in debts:
        sep_bal = float(d.get('separation_balance') or 0)
        curr_bal = float(d.get('current_balance') or 0)
        
        pdf.cell(52, 6.5, str(d.get('creditor_name')), 1, 0, 'L')
        pdf.cell(34, 6.5, str(d.get('account_holder')).capitalize(), 1, 0, 'L')
        pdf.cell(34, 6.5, format_curr(sep_bal), 1, 0, 'R')
        pdf.cell(34, 6.5, format_curr(curr_bal), 1, 0, 'R')
        pdf.set_font('Helvetica', 'B', 8)
        pdf.cell(36, 6.5, format_curr(sep_bal), 1, 1, 'R')
        pdf.set_font('Helvetica', '', 8)
        
    if not debts:
        pdf.cell(190, 6.5, 'No family debts logged.', 1, 1, 'C')
        
    pdf.ln(10)
    
    # 4. Summary Box Card
    pdf.set_fill_color(235, 248, 255)
    pdf.set_draw_color(43, 108, 176)
    pdf.rect(10, pdf.get_y(), 190, 38, 'FD')
    
    pdf.set_xy(12, pdf.get_y() + 2)
    pdf.set_font('Helvetica', 'B', 10.5)
    pdf.set_text_color(43, 108, 176)
    pdf.cell(0, 5, 'Summary of Division Calculations', ln=True)
    
    pdf.set_font('Helvetica', '', 9)
    pdf.set_text_color(45, 55, 72)
    pdf.cell(120, 4.5, 'Protected Excluded Value (Kept 100% by claimant):')
    pdf.cell(60, 4.5, format_curr(total_excluded), ln=True, align='R')
    
    pdf.cell(120, 4.5, 'Total Divisible Family Assets:')
    pdf.cell(60, 4.5, format_curr(total_family_assets), ln=True, align='R')
    
    pdf.cell(120, 4.5, 'Total Divisible Family Debts (Separation Date values):')
    pdf.cell(60, 4.5, f"-{format_curr(total_family_debts)}", ln=True, align='R')
    
    pdf.set_font('Helvetica', 'B', 10)
    pdf.set_text_color(26, 54, 93)
    pdf.cell(120, 5, 'Net Divisible Family Property (Assets less Debts):')
    pdf.cell(60, 5, format_curr(net_family_property), ln=True, align='R')
    
    pdf.set_font('Helvetica', 'B', 11)
    pdf.set_text_color(43, 108, 176)
    pdf.cell(120, 5.5, 'Presumed 50/50 Individual Net Share:')
    pdf.cell(60, 5.5, format_curr(equal_share), ln=True, align='R')
    
    return bytes(pdf.output())

def generate_timeline_pdf(payload):
    try:
        import weasyprint
        return generate_timeline_with_weasyprint(payload)
    except Exception as e:
        print(f"WeasyPrint timeline PDF failed: {e}. Falling back to FPDF2...", file=sys.stderr)
        return generate_timeline_with_fpdf(payload)

def generate_timeline_with_weasyprint(payload):
    import weasyprint
    events = payload.get('events', [])
    
    events_rows = ""
    for ev in events:
        exhibits_html = ""
        for ex in ev.get('associated_exhibits', []):
            video_meta = ""
            if ex.get('type') == 'Video Recording':
                video_meta = f'<br/><strong>Video Metadata:</strong> {ex.get("note")}'
            exhibits_html += f"""
            <div class="exhibit-item">
                <strong>Exhibit {ex.get('exhibit_letter')}:</strong> {ex.get('fileName')} &mdash; <em>"{ex.get('description')}"</em>{video_meta}
            </div>
            """
            
        events_rows += f"""
        <div class="timeline-event">
            <span class="event-date">{ev.get('event_date')}</span>
            <span class="event-meta">via {ev.get('source_affidavit')} (Para {ev.get('source_paragraph')})</span>
            <div class="event-title">{ev.get('title')}</div>
            <div class="event-desc">{ev.get('description')}</div>
            <div style="margin-top: 5px;">{exhibits_html}</div>
        </div>
        """
        
    if not events:
        events_rows = '<p class="text-center text-muted">No timeline events extracted yet.</p>'
        
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Court Affidavit Timeline</title>
        <style>
            @page {{
                size: letter;
                margin: 0.8in;
                @bottom-right {{
                    content: "Page " counter(page) " of " counter(pages);
                    font-size: 9pt;
                    color: #718096;
                }}
                @bottom-left {{
                    content: "Master Timeline Event Ledger";
                    font-size: 9pt;
                    color: #718096;
                }}
            }}
            body {{
                font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                color: #2d3748;
                line-height: 1.5;
                font-size: 10pt;
            }}
            .court-header {{
                text-align: center;
                margin-bottom: 25px;
                border-bottom: 3px double #2b6cb0;
                padding-bottom: 12px;
            }}
            .court-name {{
                font-size: 14pt;
                font-weight: bold;
                color: #1a365d;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }}
            .ledger-title {{
                font-size: 16pt;
                font-weight: bold;
                color: #2b6cb0;
                margin-top: 5px;
            }}
            .timeline-event {{
                border-left: 2px solid #6366f1;
                margin-left: 10px;
                padding-left: 18px;
                position: relative;
                margin-bottom: 20px;
                page-break-inside: avoid;
            }}
            .timeline-event::before {{
                content: "";
                position: absolute;
                left: -6px;
                top: 4px;
                width: 10px;
                height: 10px;
                border-radius: 50%;
                background-color: #6366f1;
                border: 2px solid white;
            }}
            .event-date {{
                font-family: monospace;
                font-weight: bold;
                font-size: 9.5pt;
                color: #4f46e5;
                background-color: #f5f3ff;
                padding: 2px 6px;
                border-radius: 4px;
            }}
            .event-meta {{
                font-size: 8.5pt;
                color: #718096;
                margin-left: 8px;
            }}
            .event-title {{
                font-size: 11pt;
                font-weight: bold;
                color: #2d3748;
                margin-top: 6px;
            }}
            .event-desc {{
                font-size: 9.5pt;
                color: #4a5568;
                margin-top: 4px;
            }}
            .exhibit-item {{
                font-size: 8.5pt;
                color: #4f46e5;
                background-color: #f5f3ff;
                border: 1px solid #e0dbff;
                border-radius: 3px;
                padding: 2px 6px;
                margin-top: 4px;
                display: inline-block;
            }}
            .text-center {{ text-align: center; }}
            .text-muted {{ color: #a0aec0; }}
        </style>
    </head>
    <body>
        <div class="court-header">
            <div class="court-name">Supreme Court of British Columbia</div>
            <div class="ledger-title">Master Timeline Event Ledger</div>
        </div>
        
        <div style="margin-top: 20px;">
            {events_rows}
        </div>
    </body>
    </html>
    """
    return weasyprint.HTML(string=html_content).write_pdf()

def generate_timeline_with_fpdf(payload):
    from fpdf import FPDF
    events = payload.get('events', [])
    
    class PDF(FPDF):
        def header(self):
            self.set_font('Helvetica', 'B', 13)
            self.set_text_color(26, 54, 93)
            self.cell(0, 7, 'SUPREME COURT OF BRITISH COLUMBIA', ln=True, align='C')
            self.set_font('Helvetica', 'B', 14)
            self.set_text_color(43, 108, 176)
            self.cell(0, 8, 'Master Timeline Event Ledger', ln=True, align='C')
            self.ln(1)
            self.set_draw_color(43, 108, 176)
            self.set_line_width(0.7)
            self.line(10, self.get_y(), 200, self.get_y())
            self.ln(6)
            
        def footer(self):
            self.set_y(-15)
            self.set_x(10)
            self.set_font('Helvetica', 'I', 8)
            self.set_text_color(113, 128, 150)
            self.cell(0, 10, f'Page {self.page_no()}/{{nb}} | Master Timeline Event Ledger', align='C')
            
    pdf = PDF()
    pdf.alias_nb_pages()
    pdf.add_page()
    
    pdf.set_text_color(45, 55, 72)
    
    for ev in events:
        pdf.set_font('Helvetica', 'B', 9.5)
        pdf.set_text_color(79, 70, 229)
        pdf.cell(30, 6, f"[{ev.get('event_date')}]")
        
        pdf.set_font('Helvetica', 'I', 8.5)
        pdf.set_text_color(113, 128, 150)
        pdf.cell(0, 6, f"via {ev.get('source_affidavit')} (Para {ev.get('source_paragraph')})", ln=True)
        
        pdf.set_font('Helvetica', 'B', 10.5)
        pdf.set_text_color(45, 55, 72)
        pdf.cell(0, 6, str(ev.get('title')), ln=True)
        
        pdf.set_font('Helvetica', '', 9.5)
        pdf.set_text_color(74, 85, 104)
        pdf.multi_cell(0, 5, str(ev.get('description')))
        
        # Render exhibits
        exhibits = ev.get('associated_exhibits', [])
        if exhibits:
            pdf.ln(1)
            pdf.set_font('Helvetica', 'B', 8.5)
            pdf.set_text_color(79, 70, 229)
            pdf.cell(10)
            pdf.cell(0, 4, "Linked Exhibits:", ln=True)
            for ex in exhibits:
                pdf.set_font('Helvetica', '', 8.5)
                pdf.set_text_color(74, 85, 104)
                pdf.set_x(25)
                
                ex_text = f"Exhibit {ex.get('exhibit_letter')}: {ex.get('fileName')} -- \"{ex.get('description')}\""
                pdf.multi_cell(0, 4, ex_text)
                
                if ex.get('type') == 'Video Recording':
                    pdf.set_x(25)
                    pdf.set_font('Helvetica', 'B', 8)
                    pdf.multi_cell(0, 4, f"Video Metadata: {ex.get('note')}")
                pdf.ln(1)
        pdf.ln(4)
        
    if not events:
        pdf.set_font('Helvetica', 'I', 10)
        pdf.cell(0, 10, 'No timeline events extracted yet.', align='C')
        
    return bytes(pdf.output())
