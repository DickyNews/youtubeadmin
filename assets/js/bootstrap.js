try{let d=JSON.parse(localStorage.getItem(KEY)||'null');if(d){let all={...d.download,...d.tasks,...d.routes};ids.forEach(id=>{if(typeof all[id]==='string'&&$(id))$(id).value=all[id]})}}catch(e){}$('jsonOutput').value=json();

