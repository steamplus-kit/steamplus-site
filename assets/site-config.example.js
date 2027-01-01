// Copy to site-config.js at deploy time and fill in the public channel URLs.
// Never commit site-config.js to Git; never write private IPs, internal ports or credentials here.
window.SP_SITE_CONFIG = {
  feedUrl: 'https://updates.example.com/steamplus/latest.json',
  downloadUrl: 'https://updates.example.com/steamplus/download/SteamPlus-local.zip',
  version: '3.2.0',
  sizeLabel: '6.2 MB'
};
