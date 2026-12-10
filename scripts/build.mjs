import {cp,mkdir,rm} from "node:fs/promises";
await rm("dist",{recursive:true,force:true});
await mkdir("dist/data",{recursive:true});
for(const file of ["index.html","styles.css","app.mjs","engine.mjs","study.mjs","data/scope.json"])await cp(file,"dist/"+file);
console.log("Static build ready");
