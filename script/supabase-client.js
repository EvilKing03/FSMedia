// Lien "réinitialiser le mot de passe" ouvert sur une autre page : renvoyer vers auth.html
if (location.hash.includes('type=recovery') && !location.pathname.endsWith('auth.html')) {
  location.replace(new URL('auth.html?reset=1', location.href).href + location.hash);
}

const _sb = window.supabase.createClient(
  'https://gyvocewmcvzcfggaptkx.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5dm9jZXdtY3Z6Y2ZnZ2FwdGt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc4MTA1MTQsImV4cCI6MjA5MzM4NjUxNH0.GNEBd0PYy3SjXY1lCXTJC-KMYCtPfI0WUgPuJXmofMI'
);
