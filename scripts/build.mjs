import {cp,mkdir,rm} from "node:fs/promises";
await rm("dist",{recursive:true,force:true});
await mkdir("dist/data",{recursive:true});
await mkdir("dist/assets/brand",{recursive:true});
for(const file of ["index.html","styles.css","app.mjs","engine.mjs","study.mjs","prompt.mjs","materials-schema.mjs","materials.mjs","theme.mjs","focus.mjs","focus-study.mjs","catalog.mjs","data/scope.json","data/event-loop.json","assets/brand/favicon.svg","assets/brand/favicon-32.png","assets/brand/apple-touch-icon.png"])await cp(file,"dist/"+file);
console.log("Static build ready");
