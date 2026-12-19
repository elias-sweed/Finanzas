const fs=require('fs');
const s=fs.readFileSync('C:/Users/Master Games/Desktop/Finanzas/src/App.tsx','utf8');
const a=s.indexOf("{/* Flujo de gastos */}");
const b=s.indexOf("{/* Formularios rápidos */}");
console.log(a,b);
