from pathlib import Path
from bs4 import BeautifulSoup
import json,re
root=Path(__file__).parent
info=json.loads((root/'content.json').read_text(encoding='utf-8'))
soup=BeautifulSoup((root/'index.html').read_text(encoding='utf-8'),'html.parser')
for ch in info['chapters']:
    section=soup.select_one('[data-screen="'+ch['id']+'"]')
    if not section: raise ValueError('Missing chapter '+ch['id'])
    section.select_one('.chapter-hero p').string=ch['introduction']
    section.select_one('.story-card > p').string=ch['discovery']
    if ch.get('visual'):
        figure=section.select_one('.topic-visual')
        if figure:
            figure.select_one('img')['src']=ch['visual']['src']
            figure.select_one('img')['alt']=ch['visual']['alt']
            figure.select_one('.topic-visual-caption').string=ch['visual']['caption']
    extra=ch.get('extraVisual')
    extra_block=section.select_one('.topic-visual-secondary')
    if extra and extra_block:
        extra_block.select_one('img')['src']=extra['src']
        extra_block.select_one('img')['alt']=extra['alt']
        extra_block.select_one('.topic-visual-caption').string=extra['caption']
    tasks={t['id']:t for t in ch['tasks']}
    for block in section.select('.challenge'):
        task=tasks[block['data-task']]
        if task.get('guide'):
            block['data-elik-guide']=json.dumps(task['guide'],ensure_ascii=False,separators=(',',':'))
        for old in block.select('.hint'):
            old.decompose()
        if task['kind']!=block['data-kind']: raise ValueError('Task type mismatch '+task['id'])
        block.select_one('h4').string=task['question']
        block.select_one('.explanation').string=task['explanation']
        if task['kind'] in ('single','multi'):
            options=block.select('.choice')
            if len(options)!=len(task['options']): raise ValueError('Option count changed '+task['id'])
            for el,item in zip(options,task['options']):
                caption=el.select_one('.letter')
                for node in list(el.contents):
                    if node is not caption: node.extract()
                el.append(item['label'])
                if task['kind']=='single':
                    el['data-correct']='true' if item['correct'] else 'false'
            if task['kind']=='multi':
                block.select_one('.multi-choices')['data-answer']=','.join(str(i) for i,x in enumerate(task['options']) if x['correct'])
        elif task['kind']=='match':
            pair_dict={str(item['key']):item for item in task['pairs']}
            for el in block.select('.pair-option'):
                el.string=pair_dict[el['data-key']][el['data-side']]
        elif task['kind']=='order':
            steps={str(item['position']):item['label'] for item in task['steps']}
            for el in block.select('.order-item'):
                num=el.select_one('.order-number')
                for node in list(el.contents):
                    if node is not num: node.extract()
                el.append(steps[el['data-step']])
html=re.sub(r'(?is)^(?:\s*<!doctype\s+html\s*>\s*)+','<!doctype html>\n',str(soup))
(root/'index.html').write_text(html,encoding='utf-8')
print('Updated index.html from content.json: '+str(len(info['chapters']))+' sections')
