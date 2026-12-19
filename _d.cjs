const fs=require('fs');
const s=fs.readFileSync('C:/Users/Master Games/Desktop/Finanzas/src/App.tsx','utf8');
const i=s.indexOf("const [showSplash, setShowSplash]");
console.log(s.slice(i, i+420));
