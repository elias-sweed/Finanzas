const fs=require('fs');
const s=fs.readFileSync('C:/Users/Master Games/Desktop/Finanzas/src/App.tsx','utf8');
const i=s.indexOf('export default function App()');
console.log(s.slice(i,i+500));
