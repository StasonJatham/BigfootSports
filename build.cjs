const esbuild=require('esbuild')
const fs=require('node:fs/promises')
const common={bundle:true,minify:true,legalComments:'none',logLevel:'info'}
const browser={...common,alias:{three:'./browser-three.cjs'}}
async function renderer(){
  const output=await esbuild.build({...common,entryPoints:['renderer.js'],globalName:'BigfootRenderer',write:false})
  const js=output.outputFiles[0].text.replace(/[ \t]+\/\/[^\n`]+/g,'')
  await fs.writeFile('engine.js',js)
}
async function games(){
  const builds=[{entryPoints:['main.js'],outfile:'game.js'}]
  for(const name of ['alpine','dash','precision','race','vertical']){
    builds.push({
      stdin:{contents:`import sports from './${name}.js';document.currentScript.sports=sports`,resolveDir:process.cwd()},
      outfile:'sports/'+name+'.js'
    })
  }
  await Promise.all(builds.map(async options=>{
    if(process.argv[2]==='dev')await (await esbuild.context({...browser,...options})).watch()
    else await esbuild.build({...browser,...options})
  }))
}
Promise.all([process.argv[2]!=='game'&&renderer(),process.argv[2]!=='renderer'&&games()]).catch(e=>{
  console.error(e.message)
  process.exitCode=1
})
