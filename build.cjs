const esbuild=require('esbuild')
const fs=require('node:fs/promises')
const common={bundle:true,minify:true,legalComments:'none',logLevel:'info'}
const shaders={name:'shader-text',setup(build){
  build.onEnd(async result=>{
    if(result.errors.length)return
    for(const file of result.outputFiles)await fs.writeFile(file.path,file.text.replace(/[ \t]+\/\/[^\n`]+/g,'').replace(/[ \t]+$/gm,''))
  })
}}
const browser={...common,alias:{three:'./browser-three.cjs'}}
async function renderer(){
  await esbuild.build({...common,entryPoints:['renderer.js'],outfile:'engine.js',globalName:'BigfootRenderer',write:false,plugins:[shaders]})
}
async function games(){
  const builds=[{entryPoints:['main.js'],outfile:'game.js'},
    {entryPoints:['replay.mjs'],outfile:'verifier.mjs',alias:{},write:false,plugins:[shaders],platform:'node',format:'esm'}]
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
