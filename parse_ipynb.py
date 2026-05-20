import json
import os

with open(r'c:\Users\DELL\Documents\SKRIPSI\Vibeskripsi\SKRIPSI\KodeFinal Achmad Khafid Zakariya.ipynb', 'r', encoding='utf-8') as f:
    notebook = json.load(f)

cells_js = []
for cell in notebook.get('cells', []):
    ctype = cell.get('cell_type', 'code')
    source_lines = cell.get('source', [])
    if isinstance(source_lines, list):
        source = "".join(source_lines)
    else:
        source = source_lines
        
    exec_count = cell.get('execution_count', 'null')
    if exec_count is None: exec_count = 'null'
    
    # Escape for JS template literal
    source_esc = source.replace('\\', '\\\\').replace('`', '\\`').replace('$', '\\$')
    
    cells_js.append(f'''        {{
            "type": "{ctype}",
            "execution_count": {exec_count},
            "source": `{source_esc}`
        }}''')

js_content = '''window.notebookData = {
    'kodefinal.ipynb': {
      language: 'python',
      cells: [
''' + ',\n'.join(cells_js) + '''
      ]
    }
};'''

output_path = r'c:\Users\DELL\Documents\SKRIPSI\Vibeskripsi\Presentation\js\notebook_data.js'
with open(output_path, 'w', encoding='utf-8') as f:
    f.write(js_content)

print(f'Successfully wrote notebook data to {output_path}')
