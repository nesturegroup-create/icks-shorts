const mod = require('node:module');
const fs = require('fs');
const src = fs.readFileSync(process.argv[1], 'utf8');
const stripped = mod.stripTypeScriptTypes(src, {
    mode: 'transform'
});
fs.writeFileSync(process.argv[2], stripped);
console.log('ok', stripped.length, 'bytes');
