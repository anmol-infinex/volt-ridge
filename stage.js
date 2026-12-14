import fs from 'node:fs'
fs.mkdirSync('vercel',{recursive:true})
for(const file of 'garage.js audio.js race.js engine.js gp.webp sky.webp trees.webp title.woff2 THREE-LICENSE FONT-LICENSE'.split(' '))fs.copyFileSync(file,'vercel/'+file)
fs.writeFileSync('vercel/index.html',fs.readFileSync('index.html','utf8').replaceAll('volt-ridge.anmol-infinex.workers.dev','volt-ridge-orpin.vercel.app').replace('<title>','<meta name="robots" content="noindex,nofollow"><title>'))
fs.writeFileSync('vercel/robots.txt','User-agent: *\nDisallow: /\n')
fs.writeFileSync('vercel/vercel.json',JSON.stringify({rewrites:[{source:'/sync',destination:'https://volt-ridge.anmol-infinex.workers.dev/sync'}],headers:[{source:'/(.*)',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]}]},null,2))
