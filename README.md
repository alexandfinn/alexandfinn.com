# alexandfinn.com

[![Netlify Status](https://api.netlify.com/api/v1/badges/772d44a7-0fb4-47f9-9849-1261dbf856cf/deploy-status)](https://app.netlify.com/projects/alexandfinn/deploys)

The Alex & Finn website is a single static page. Its HTML, styles, and animated lettering are served directly from the repository.

## Deployment

Netlify deploys pushes to `main`. The build copies the homepage and downloads
the published static files from the Tessere release. Netlify serves those files
at `tessere.alexandfinn.com`. A build hook from the private
`alexandfinn/tessere` repository also triggers this build when the game changes.

## Local preview

Run a static file server from the repository root, for example:

```sh
python3 -m http.server 4173
```
