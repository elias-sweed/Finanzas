const fs=require('fs');
const s=fs.readFileSync('C:/Users/Master Games/Desktop/Finanzas/src/App.tsx','utf8');
const lines = s.split(/\r?\n/);
lines.forEach((l,i)=>{ if(/showSplash|setShowSplash|splashStarted|splashTimerRef|startSplashTimer/.test(l)) console.log((i+1)+': '+l.trim()); });
