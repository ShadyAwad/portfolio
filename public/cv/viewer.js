const toolbar = document.querySelector('nav');
const back = toolbar.querySelector('#back');
const share = toolbar.querySelector('button');
const status = toolbar.querySelector('output');
const url = document.querySelector('link[rel="canonical"]').href;
let arabic = false;
try {
    document.documentElement.dataset.theme = localStorage.getItem('awad-portfolio-theme') === 'light' ? 'light' : 'dark';
    arabic = (new URLSearchParams(location.search).get('lang') || localStorage.getItem('user_language') || localStorage.getItem('awad-portfolio-lang')) === 'ar';
} catch { /* Storage may be disabled. */ }

if (arabic) {
    toolbar.lang = 'ar';
    toolbar.dir = 'rtl';
    back.textContent = 'العودة إلى الموقع';
    toolbar.querySelector('#pdf').textContent = 'تنزيل PDF';
    share.textContent = 'مشاركة السيرة الذاتية';
}

if (document.referrer.split('?')[0] === back.href && history.length > 1) {
    back.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.back();
    });
}

share.hidden = false;
share.addEventListener('click', async () => {
    status.textContent = '';
    if (navigator.share) {
        try {
            await navigator.share({ title: document.title, url });
            status.textContent = arabic ? 'تمت المشاركة' : 'Shared';
            return;
        } catch (error) {
            if (error.name === 'AbortError') return;
        }
    }
    try {
        await navigator.clipboard.writeText(url);
        status.textContent = arabic ? 'تم نسخ الرابط' : 'Link copied';
    } catch {
        status.textContent = (arabic ? 'انسخ الرابط يدويًا ' : 'Copy this link manually ') + url;
    }
});
