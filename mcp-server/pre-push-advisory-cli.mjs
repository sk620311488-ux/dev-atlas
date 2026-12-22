import { analyzePushRisk } from './prePushAdvisory.mjs'
const [repository,oldCommit,newCommit,...flags]=process.argv.slice(2)
if(flags.length!==1||flags[0]!=='--consent'||!repository||!oldCommit||!newCommit){
 console.error('Usage: node mcp-server/pre-push-advisory-cli.mjs <absolute-checkout> <old-commit> <new-commit> --consent')
 process.exitCode=2
}else{
 // Always advisory, including unavailable analysis. No hook installation or push.
 console.log(JSON.stringify(await analyzePushRisk(repository,{oldCommit,newCommit,explicitConsent:true}),null,2))
}
