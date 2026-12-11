(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const pageLoads=new Map(),uploadSaves=new Map();let token='',expiryTimer,records=[],selected,archiving=false,uploadRevision=0;
  let partialSubmissionId;
  function tell(text){$('admin-message').textContent=text;$('admin-message').hidden=!text;}
  function reset(){window.AdminNavigation?.stop();pageLoads.clear();uploadSaves.clear();token='';clearTimeout(expiryTimer);records=[];window.ScoreClassAdmin?.stop();window.ScoreWorkspace?.stop();window.BrandAdmin?.stop();$('admin-history-list').replaceChildren();$('admin-history-panel').hidden=true;$('admin-login-panel').hidden=false;$('admin-logout').hidden=true;$('archive-dialog').close();$('upload-reason-dialog').close();}
  async function busy(button,label,fn){const old=button.textContent;button.disabled=true;button.textContent=label;try{await fn();}catch(error){if(/Administrator session expired/i.test(error.message))reset();tell(error.message);}finally{button.disabled=false;button.textContent=old;}}
  async function openPage(page){const key=page==='scoring'||page==='lecturers'?'workspace':page;if(pageLoads.has(key))return;const session=token;const work=(async()=>{try{if(key==='branding')await window.BrandAdmin.start(session);else if(key==='classes')await window.ScoreClassAdmin.start(session);else if(key==='workspace')await window.ScoreWorkspace.start(session);else if(key==='history'){$('admin-history-panel').hidden=false;await history();}}catch(error){if(session===token){pageLoads.delete(key);tell(error.message);}}})();pageLoads.set(key,work);await work;}
  async function history(){
    const session=token,revision=uploadRevision;
    const data=await window.ScoreAPI.request({action:'score.admin.history',token:session});
    if(session!==token)return;
    if(revision!==uploadRevision)return history();
    records=data.submissions;
    updateHistoryFilter('programme');
    updateHistoryFilter('level');
    render();
  }
  function courseFilterValue(record,field){
    return String(record.course[field]??'').trim();
  }
  function updateHistoryFilter(field){
    const select=$('admin-'+field+'-filter');
    const selectedValue=select.value;
    const values=[...new Set(records.map(record=>courseFilterValue(record,field)))].filter(Boolean);
    values.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    select.replaceChildren(select.options[0],...values.map(value=>new Option(value,value)));
    select.value=values.includes(selectedValue)?selectedValue:'';
  }
  function uploadStatusControl(record){
    const id=record.submissionId;
    const field=document.createElement('div');field.className='school-upload-status';
    const label=document.createElement('label');label.textContent='School portal upload status';
    const select=document.createElement('select');select.id='school-upload-'+id;label.htmlFor=select.id;
    const feedback=document.createElement('p');feedback.id=select.id+'-feedback';feedback.setAttribute('role','status');
    select.setAttribute('aria-describedby',feedback.id);
    select.append(new Option('Not checked',''),new Option('Uploaded','uploaded'),new Option('Partially uploaded','partially-uploaded'),new Option('Not uploaded','not-uploaded'));
    select.options[0].disabled=true;
    select.value=uploadSaves.get(id)??record.uploadStatus??'';
    select.dataset.uploadStatus=record.uploadStatus??'';
    select.disabled=uploadSaves.has(id);
    feedback.textContent=select.disabled?'Saving…':'';
    select.addEventListener('change',()=>{
      if(select.value==='partially-uploaded'){
        select.value=record.uploadStatus??'';
        openUploadReason(record);
      }else saveUploadStatus(id,select.value);
    });
    const details=document.createElement('div');details.id=select.id+'-details';
    details.hidden=record.uploadStatus!=='partially-uploaded';
    const reason=document.createElement('p');reason.id=select.id+'-reason';reason.textContent=record.uploadReason??'';
    const edit=document.createElement('button');edit.type='button';edit.className='button secondary';edit.textContent='Edit reason';
    edit.addEventListener('click',()=>openUploadReason(record));
    details.append(reason,edit);
    field.append(label,select,details,feedback);
    return field;
  }
  function openUploadReason(record){
    if(uploadSaves.has(record.submissionId))return;
    partialSubmissionId=record.submissionId;
    $('upload-reason-summary').textContent=`${record.course.code} · Version ${record.version}`;
    $('upload-reason').value=record.uploadReason??'';
    $('upload-reason-feedback').textContent='';
    $('upload-reason-dialog').showModal();
  }
  async function saveUploadStatus(submissionId,uploadStatus,uploadReason=''){
    const session=token,controlId='school-upload-'+submissionId;
    uploadSaves.set(submissionId,uploadStatus);
    if($(controlId)){
      $(controlId).disabled=true;
      $(controlId+'-feedback').textContent='Saving…';
    }
    let message;
    try{
      const result=await window.ScoreAPI.request({action:'score.admin.upload-status',token:session,submissionId,uploadStatus,uploadReason});
      if(session!==token)return;
      uploadRevision++;
      const record=records.find(r=>r.submissionId===submissionId);
      record.uploadStatus=result.uploadStatus;
      record.uploadReason=result.uploadReason??'';
      const filter=$('admin-upload-filter').value;
      if(filter&&filter!==record.uploadStatus)render();
      else updateHistoryCount(matchingSubmissions());
      message='Upload status saved.';
      return true;
    }catch(error){
      if(session!==token)return;
      if(/Administrator session expired/i.test(error.message)){reset();tell(error.message);return;}
      message='Could not save upload status. '+error.message;
      return message;
    }finally{
      if(session===token){
        uploadSaves.delete(submissionId);
        const control=$(controlId);
        if(control){
          const record=records.find(r=>r.submissionId===submissionId);
          control.value=record.uploadStatus??'';
          control.dataset.uploadStatus=control.value;
          $(controlId+'-details').hidden=record.uploadStatus!=='partially-uploaded';
          $(controlId+'-reason').textContent=record.uploadReason??'';
          control.disabled=false;
          $(controlId+'-feedback').textContent=message;
        }
      }
    }
  }
  function matchingSubmissions(){
    const term=$('admin-search').value.trim().toLowerCase();
    const filter=$('admin-upload-filter').value;
    const programme=$('admin-programme-filter').value;
    const level=$('admin-level-filter').value;
    return records.filter(r=>
      (!filter||r.uploadStatus===filter)&&
      (!programme||courseFilterValue(r,'programme')===programme)&&
      (!level||courseFilterValue(r,'level')===level)&&
      [r.course.code,r.course.title,r.course.programme,r.course.level,r.course.session,r.lecturerName].join(' ').toLowerCase().includes(term)
    );
  }
  function updateHistoryCount(shown){
    const uploaded=shown.filter(record=>record.uploadStatus==='uploaded').length;
    $('admin-history-count').textContent=`Showing ${shown.length} of ${records.length} submissions · ${uploaded} uploaded to the school portal in this view`;
  }
  function render(){
    const shown=matchingSubmissions();
    updateHistoryCount(shown);
    if(!shown.length){const p=document.createElement('p');p.className='muted';p.textContent='No submissions match the current filters.';$('admin-history-list').replaceChildren(p);return;}
    $('admin-history-list').replaceChildren(...shown.map(r=>{
      const card=document.createElement('article');card.className='admin-submission';
      const title=document.createElement('h3');title.textContent=`${r.course.code} · ${r.course.title} · Version ${r.version}`;
      const meta=document.createElement('p');meta.textContent=`${r.course.programme} · ${r.course.level} · ${r.course.session} · Semester ${r.course.semester}`;
      const info=document.createElement('p');info.textContent=`Lecturer: ${r.lecturerName} · ${r.count} students · Submitted ${r.submittedAt}`;
      const badge=document.createElement('span');badge.className='badge '+(r.archived?'':'ready');badge.textContent=r.archived?'Archived':'Locked';
      card.append(title,meta,info,badge,uploadStatusControl(r));
      if(r.additions?.length){
        const review=document.createElement('details'),summary=document.createElement('summary');summary.textContent=`Review ${r.additions.length} lecturer-added student${r.additions.length===1?'':'s'}`;review.className='class-create';review.append(summary);
        for(const a of r.additions){const note=document.createElement('p');note.textContent=`${a.name} · ${a.matNo} · ${a.registrationType}. Reason: ${a.reason}. Added by ${a.addedBy} at ${a.addedAt}. ${a.reviewStatus}`;review.append(note);}card.append(review);
      }
      if(r.archive){const note=document.createElement('p');note.textContent=`Archived ${r.archive.at} by ${r.archive.actor}. Reason: ${r.archive.reason}`;card.append(note);}
      for(const [label,kind] of [['Download Excel','excel'],['Download PDF','pdf']]){
        const button=document.createElement('button');button.type='button';button.className='button secondary';button.textContent=label;
        button.addEventListener('click',()=>busy(button,'Preparing…',async()=>{const session=token;const data=await window.ScoreAPI.request({action:'score.admin.snapshot',token:session,submissionId:r.submissionId});if(session!==token)return;await window.ScoreExports[kind](data.snapshot);}));card.append(button);
      }
      if(!r.archived){const button=document.createElement('button');button.type='button';button.className='button primary';button.textContent='Archive and reopen';button.addEventListener('click',()=>{selected=r;$('archive-summary').textContent=`${r.course.code} · ${r.course.level} · Version ${r.version}`;$('archive-reason').value='';$('archive-dialog').showModal();});card.append(button);}
      return card;
    }));
  }
  $('admin-login-form').addEventListener('submit',event=>{event.preventDefault();busy($('admin-signin'),'Signing in…',async()=>{
    try{const result=await window.ScoreAPI.request({action:'score.admin.login',key:$('admin-key').value});token=result.token;window.AdminNavigation?.start(openPage);$('admin-login-panel').hidden=true;$('admin-logout').hidden=false;expiryTimer=setTimeout(()=>{reset();tell('Your administrator session expired. Sign in again.');},Math.max(0,result.expires-Date.now()));tell('Administrator access verified.');}finally{$('admin-key').value='';}
  });});
  $('admin-refresh').addEventListener('click',()=>busy($('admin-refresh'),'Refreshing…',history));
  $('admin-search').addEventListener('input',render);
  $('admin-upload-filter').addEventListener('change',render);
  $('admin-programme-filter').addEventListener('change',render);
  $('admin-level-filter').addEventListener('change',render);
  $('cancel-upload-reason').addEventListener('click',()=>$('upload-reason-dialog').close());
  $('upload-reason-dialog').addEventListener('cancel',event=>{if(uploadSaves.has(partialSubmissionId))event.preventDefault();});
  $('upload-reason-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(uploadSaves.has(partialSubmissionId))return;
    const reason=$('upload-reason').value.trim();
    const feedback=$('upload-reason-feedback');
    if(!reason){feedback.textContent='Enter a reason for the partial upload.';$('upload-reason').focus();return;}
    const controls=[$('save-upload-reason'),$('cancel-upload-reason'),$('upload-reason')];
    controls.forEach(control=>control.disabled=true);
    feedback.textContent='Saving…';
    try{
      const result=await saveUploadStatus(partialSubmissionId,'partially-uploaded',reason);
      if(result===true)$('upload-reason-dialog').close();
      else feedback.textContent=result??'';
    }finally{controls.forEach(control=>control.disabled=false);}
  });
  $('cancel-archive').addEventListener('click',()=>$('archive-dialog').close());
  $('archive-dialog').addEventListener('cancel',event=>{if(archiving)event.preventDefault();});
  $('archive-form').addEventListener('submit',event=>{event.preventDefault();busy($('confirm-archive'),'Archiving…',async()=>{
    if(!selected||archiving)return;archiving=true;$('cancel-archive').disabled=true;
    try{await window.ScoreAPI.request({action:'score.admin.archive',token,submissionId:selected.submissionId,reason:$('archive-reason').value.trim()});$('archive-dialog').close();await history();tell('Previous submission archived. The course is available for a new submission.');}
    finally{archiving=false;$('cancel-archive').disabled=false;}
  });});
  $('admin-logout').addEventListener('click',async()=>{const oldToken=token;reset();tell('Signed out.');try{await window.ScoreAPI.request({action:'score.admin.logout',token:oldToken});}catch{tell('Signed out on this page. The server session will expire automatically.');}});
})();
