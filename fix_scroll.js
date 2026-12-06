const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const targetFiles = ['GrnMaster.jsx', 'SaleMaster.jsx', 'SaleReturnMaster.jsx'];

targetFiles.forEach(file => {
  const filePath = path.join(dir, file);
  if (!fs.existsSync(filePath)) return;
  
  let content = fs.readFileSync(filePath, 'utf8');

  // 1. Change <div className="flex-1 overflow-auto"> to <div className="flex-1 flex flex-col overflow-hidden">
  content = content.replace(/<div className="flex-1 overflow-auto">/g, 
    '<div className="flex-1 flex flex-col overflow-hidden">');

  // 2. Change <div className="p-6"> to <div className="p-6 flex flex-col flex-1 overflow-hidden">
  // Since there are multiple "p-6", we might want to target the specific one.
  // We can look for `<div className="flex-1 flex flex-col overflow-hidden">\n            <div className="p-6">`
  content = content.replace(/<div className="flex-1 flex flex-col overflow-hidden">\s*<div className="p-6">/g, 
    '<div className="flex-1 flex flex-col overflow-hidden">\n            <div className="p-6 flex flex-col flex-1 overflow-hidden">');

  // 3. Change Details Table container
  // <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
  content = content.replace(/<div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">/g, 
    '<div className="border border-slate-200 rounded-xl shadow-sm flex flex-col flex-1 overflow-hidden">');

  // 4. Change table wrapper overflow
  // <div className="overflow-x-auto">
  // We only want the one before the table.
  content = content.replace(/<div className="overflow-x-auto">\s*<table/g, 
    '<div className="overflow-auto flex-1">\n                  <table');

  // Also make sure table header is sticky so it doesn't scroll away
  // <thead className="text-xs font-bold text-slate-700 bg-slate-100">
  content = content.replace(/<thead className="text-xs font-bold text-slate-700 bg-slate-100">/g, 
    '<thead className="text-xs font-bold text-slate-700 bg-slate-100 sticky top-0 z-20 shadow-sm">');

  fs.writeFileSync(filePath, content);
  console.log(`Updated ${file} scroll logic`);
});
