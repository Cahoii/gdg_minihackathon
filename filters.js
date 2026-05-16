// Filters module
const FILTERS = [
    { id: 'none', name: 'Gốc', apply: null },
    { id: 'grayscale', name: 'Đen Trắng', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ const g=p[i]*0.3+p[i+1]*0.59+p[i+2]*0.11; p[i]=p[i+1]=p[i+2]=g; } ctx.putImageData(d,0,0); }},
    { id: 'sepia', name: 'Sepia', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ const r=p[i],g=p[i+1],b=p[i+2]; p[i]=Math.min(255,r*0.393+g*0.769+b*0.189); p[i+1]=Math.min(255,r*0.349+g*0.686+b*0.168); p[i+2]=Math.min(255,r*0.272+g*0.534+b*0.131); } ctx.putImageData(d,0,0); }},
    { id: 'vintage', name: 'Vintage', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ p[i]=Math.min(255,p[i]*1.1+20); p[i+1]=Math.min(255,p[i+1]*0.9+10); p[i+2]=Math.min(255,p[i+2]*0.7); p[i+3]*=0.95; } ctx.putImageData(d,0,0); ctx.fillStyle='rgba(160,120,60,0.15)'; ctx.fillRect(0,0,w,h); }},
    { id: 'warm', name: 'Ấm', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ p[i]=Math.min(255,p[i]+20); p[i+2]=Math.max(0,p[i+2]-15); } ctx.putImageData(d,0,0); }},
    { id: 'cool', name: 'Lạnh', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ p[i]=Math.max(0,p[i]-15); p[i+2]=Math.min(255,p[i+2]+25); } ctx.putImageData(d,0,0); }},
    { id: 'cyberpunk', name: 'Cyberpunk', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ p[i]=Math.min(255,p[i]*1.2+10); p[i+1]=Math.max(0,p[i+1]*0.7); p[i+2]=Math.min(255,p[i+2]*1.3+20); } ctx.putImageData(d,0,0); ctx.fillStyle='rgba(247,37,133,0.08)'; ctx.fillRect(0,0,w,h); }},
    { id: 'neon', name: 'Neon', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ const avg=(p[i]+p[i+1]+p[i+2])/3; p[i]=avg>128?Math.min(255,p[i]*1.5):p[i]*0.5; p[i+1]=avg>128?Math.min(255,p[i+1]*1.4):p[i+1]*0.6; p[i+2]=avg>128?Math.min(255,p[i+2]*1.3):p[i+2]*0.4; } ctx.putImageData(d,0,0); }},
    { id: 'dramatic', name: 'Kịch tính', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ for(let j=0;j<3;j++){ let v=p[i+j]/255; v=((v-0.5)*1.8)+0.5; p[i+j]=Math.min(255,Math.max(0,v*255)); } } ctx.putImageData(d,0,0); }},
    { id: 'sunset', name: 'Hoàng hôn', apply: (ctx, w, h) => { const d = ctx.getImageData(0,0,w,h); const p = d.data; for(let i=0;i<p.length;i+=4){ p[i]=Math.min(255,p[i]*1.15+15); p[i+1]=Math.min(255,p[i+1]*0.95); p[i+2]=Math.max(0,p[i+2]*0.75-10); } ctx.putImageData(d,0,0); ctx.fillStyle='rgba(250,112,154,0.1)'; ctx.fillRect(0,0,w,h); }},
];

function applyFrame(ctx, w, h, frameId) {
    ctx.save();
    if (frameId === 'polaroid') {
        const pad = Math.min(w, h) * 0.04;
        const bot = pad * 3;
        ctx.shadowColor = 'rgba(0,0,0,0.3)';
        ctx.shadowBlur = 15;
        ctx.fillStyle = '#fafafa';
        ctx.fillRect(-pad, -pad, w + pad * 2, h + pad + bot);
        ctx.shadowBlur = 0;
        ctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);
        ctx.fillStyle = '#fafafa';
        ctx.fillRect(0, h - bot, w, bot);
        ctx.fillStyle = '#333';
        ctx.font = `${Math.min(w,h)*0.03}px 'Be Vietnam Pro'`;
        ctx.textAlign = 'center';
        ctx.fillText('Gesture Booth ✌️', w/2, h - bot/2 + 5);
    } else if (frameId === 'vintage-frame') {
        const b = Math.min(w,h)*0.03;
        ctx.strokeStyle = '#c49a6c';
        ctx.lineWidth = b;
        ctx.strokeRect(b/2, b/2, w-b, h-b);
        ctx.strokeStyle = '#8b6f4e';
        ctx.lineWidth = b*0.3;
        ctx.strokeRect(b*1.5, b*1.5, w-b*3, h-b*3);
    } else if (frameId === 'neon-frame') {
        const b = Math.min(w,h)*0.02;
        ctx.shadowColor = '#f72585';
        ctx.shadowBlur = 20;
        ctx.strokeStyle = '#f72585';
        ctx.lineWidth = b;
        ctx.strokeRect(b, b, w-b*2, h-b*2);
        ctx.shadowColor = '#4cc9f0';
        ctx.strokeStyle = '#4cc9f0';
        ctx.lineWidth = b*0.5;
        ctx.strokeRect(b*2.5, b*2.5, w-b*5, h-b*5);
        ctx.shadowBlur = 0;
    } else if (frameId === 'film') {
        const b = Math.min(w,h)*0.05;
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, b, h);
        ctx.fillRect(w-b, 0, b, h);
        const holeSize = b*0.4;
        const gap = b*1.2;
        ctx.fillStyle = '#333';
        for (let y = gap; y < h; y += gap) {
            ctx.beginPath();
            ctx.roundRect(b*0.3, y, holeSize, holeSize, 3);
            ctx.fill();
            ctx.beginPath();
            ctx.roundRect(w-b*0.3-holeSize, y, holeSize, holeSize, 3);
            ctx.fill();
        }
    }
    ctx.restore();
}

window.FILTERS = FILTERS;
window.applyFrame = applyFrame;
