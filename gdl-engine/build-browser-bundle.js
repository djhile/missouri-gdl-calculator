/* Generate the standalone browser engine and synchronize the single-file app. */
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;
const file = path.join(dir,'gdl-engine-v2.browser.js');
const old = fs.readFileSync(file,'utf8');
const modules = ['gdl-engine','record-evidence','input-validation','applicant-facts','ordinary-renewal','credential-return','applicant-status','examination-results','early-graduation','eligibility-presentation','rule-catalog','gdl-engine-v2'];
const bundle = `/* Browser bundle generated from the tested CommonJS engine modules. */\n(function (root) {\n  'use strict';\n  const definitions = Object.create(null);\n  const cache = Object.create(null);\n` + modules.map(name => `  definitions['./${name}'] = function (module, exports, require) {\n${fs.readFileSync(path.join(dir,name+'.js'),'utf8')}\n  };\n`).join('') + `  function localRequire(name) {\n    if (cache[name]) return cache[name].exports;\n    if (!definitions[name]) throw new Error('Unknown bundled module: ' + name);\n    const module = { exports: {} }; cache[name] = module;\n    definitions[name](module, module.exports, localRequire); return module.exports;\n  }\n  root.MissouriGDLEngineV2 = localRequire('./gdl-engine-v2');\n})(window);`;
new (require('node:vm').Script)(bundle);
const app = path.join(dir,'..','Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html');
const html=fs.readFileSync(app,'utf8');
if(!html.includes(old))throw Error('Embedded previous bundle not found');
fs.writeFileSync(app,html.replace(old,()=>bundle));fs.writeFileSync(file,bundle);
