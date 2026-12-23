import {createOAuthHandler} from './handler.mjs'
Deno.serve(createOAuthHandler({env:(key:string)=>Deno.env.get(key)}))
