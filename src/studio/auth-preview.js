const copy = {
  app:['App preview','معاينة التطبيق'], signIn:['Sign in','تسجيل الدخول'], signUp:['Sign up','إنشاء حساب'],
  demo:['Demo only. No real credentials are needed or saved.','هذا نموذج تجريبي فقط. لا حاجة إلى بيانات حقيقية ولا يتم حفظها.'],
  welcome:['Welcome back','أهلا بعودتك'], create:['Create your workspace','أنشئ مساحة عملك'],
  name:['Demo name','الاسم التجريبي'], email:['Demo email','البريد التجريبي'], pass:['Demo password','كلمة المرور التجريبية'],
  continue:['Continue with demo account','متابعة بالحساب التجريبي'],
  done:['Demo complete. Nothing was sent.','اكتمل العرض التجريبي. لم ترسل أي بيانات.']
};
export function mountAuthPreview(tools,preview,screen,signal) {
  const nav = document.createElement('div');
  nav.className='mock-auth-switch';
  nav.innerHTML='<button type="button" data-auth-view="app"></button><button type="button" data-auth-view="signIn"></button><button type="button" data-auth-view="signUp"></button>';
  tools.after(nav);
  const panel=document.createElement('section');
  panel.className='mock-auth-panel';
  panel.hidden=true;
  panel.setAttribute('aria-labelledby','mock-auth-heading');
  panel.innerHTML='<div class="mock-auth-card"><small data-auth-copy="demo"></small><h4 id="mock-auth-heading" tabindex="-1"></h4><div data-auth-name><span data-auth-copy="name"></span><bdi>Sam Demo</bdi></div><div><span data-auth-copy="email"></span><bdi>demo@example.test</bdi></div><div><span data-auth-copy="pass"></span><bdi>••••••••</bdi></div><button type="button" class="mock-action" data-auth-copy="continue"></button><p role="status"></p></div>';
  preview.append(panel);
  let current='app',translate=pair=>pair[0];
  function show(view,focus) {
    current=view;
    screen.hidden=view!=='app';
    panel.hidden=view==='app';
    for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.authView===view));
    const heading=panel.querySelector('h4');
    heading.textContent=translate(copy[view==='signUp'?'create':'welcome']);
    panel.querySelector('[data-auth-name]').hidden=view!=='signUp';
    panel.querySelector('[role=status]').textContent='';
    if(focus && view!=='app')heading.focus({preventScroll:true});
  }
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-auth-view]');if(b)show(b.dataset.authView,true);},{signal});
  panel.querySelector('button').addEventListener('click',()=>{panel.querySelector('[role=status]').textContent=translate(copy.done);},{signal});
  show('app',false);
  return {localize(label) {
    translate=label;
    nav.setAttribute('role','group');
    nav.setAttribute('aria-label',translate(copy.app));
    for(const b of nav.querySelectorAll('button'))b.textContent=translate(copy[b.dataset.authView]);
    for(const el of panel.querySelectorAll('[data-auth-copy]'))el.textContent=translate(copy[el.dataset.authCopy]);
    show(current,false);
  }};
}

