const fs = require('fs');
const path = require('path');

const filesToRefactor = [
  'frontend/src/pages/CompanyMaster.jsx',
  'frontend/src/pages/CustomerMaster.jsx',
  'frontend/src/pages/ProductMaster.jsx',
  'frontend/src/pages/UnitMaster.jsx',
  'frontend/src/pages/GrnMaster.jsx',
  'frontend/src/pages/SaleMaster.jsx',
  'frontend/src/pages/SaleReturnMaster.jsx',
  'frontend/src/pages/RepackMaster.jsx'
];

for (const file of filesToRefactor) {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) continue;
  let content = fs.readFileSync(filePath, 'utf8');

  // Add import if not exists
  if (!content.includes('react-hot-toast')) {
    content = content.replace(
      /import \{ useState[^}]*\} from 'react';/,
      "import { useState, useEffect, useRef } from 'react';\nimport toast from 'react-hot-toast';"
    );
  }

  // Handle Save
  content = content.replace(
    /if\s*\(!res\.ok\)\s*throw new Error\(\(await res\.json\(\)\)\.error \|\| 'Failed to save'\);\s*await fetch([a-zA-Z]+)\(\);\s*setError\(null\);\s*if\s*\(isNew\)\s*handleClear\(\);/g,
    (match, p1) => `if (!res.ok) throw new Error((await res.json()).error || 'Failed to save');\n      await fetch${p1}();\n      setError(null);\n      toast.success('Saved successfully!');\n      if (isNew) handleClear();`
  );
  
  content = content.replace(
    /if\s*\(!res\.ok\)\s*throw new Error\('Failed to save'\);\s*await fetch([a-zA-Z]+)\(\);\s*setError\(null\);\s*if\s*\(isNew\)\s*handleClear\(\);/g,
    (match, p1) => `if (!res.ok) throw new Error('Failed to save');\n      await fetch${p1}();\n      setError(null);\n      toast.success('Saved successfully!');\n      if (isNew) handleClear();`
  );

  // Handle Delete
  content = content.replace(
    /if\s*\(!res\.ok\)\s*throw new Error\('Failed to delete'\);\s*await fetch([a-zA-Z]+)\(\);\s*handleClear\(\);/g,
    (match, p1) => `if (!res.ok) throw new Error('Failed to delete');\n      await fetch${p1}();\n      handleClear();\n      toast.success('Deleted successfully!');`
  );

  // Handle Post
  content = content.replace(
    /if\s*\(!res\.ok\)\s*throw new Error\('Failed to post'\);\s*await fetch([a-zA-Z]+)\(\);\s*fetchSingle([a-zA-Z]+)\(current\.([a-zA-Z_]+)\);\s*setError\(null\);/g,
    (match, p1, p2, p3) => `if (!res.ok) throw new Error('Failed to post');\n      await fetch${p1}();\n      fetchSingle${p2}(current.${p3});\n      setError(null);\n      toast.success('Posted successfully!');`
  );
  
  content = content.replace(/setError\(err\.message\);(?!\s*toast\.error)/g, "setError(err.message);\n      toast.error(err.message);");

  fs.writeFileSync(filePath, content);
  console.log("Added toast to " + file);
}
