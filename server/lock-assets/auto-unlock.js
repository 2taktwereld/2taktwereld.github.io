const passcode=document.querySelector('#passcode');
const form=passcode.form;
let submitted=false;
form.addEventListener('submit',event=>{
  if(submitted){event.preventDefault();return;}
  submitted=true;
});
passcode.addEventListener('input',()=>{
  if(!submitted&&passcode.value.length===Number(passcode.dataset.length))form.requestSubmit();
});
