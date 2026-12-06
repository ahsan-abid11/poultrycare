const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/SaleMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

if (!content.includes('const [customers, setCustomers] = useState([]);')) {
  content = content.replace(/const \[products, setProducts\] = useState\(\[\]\);/, 
    'const [products, setProducts] = useState([]);\n  const [customers, setCustomers] = useState([]);');
}

if (!content.includes('fetch(\'http://localhost:5000/api/customers\')')) {
  content = content.replace(/const res = await fetch\(PRODUCT_API\);\n      setProducts\(await res\.json\(\)\);/, 
    'const res = await fetch(PRODUCT_API);\n      setProducts(await res.json());\n      const resCust = await fetch(\'http://localhost:5000/api/customers\');\n      setCustomers(await resCust.json());');
}

fs.writeFileSync(filePath, content);
console.log('Customers added');
