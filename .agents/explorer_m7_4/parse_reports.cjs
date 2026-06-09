const fs = require('fs');
const path = require('path');

const dir = '/Users/gp/www/Bubble/playwright-report/data';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'));

const reports = [];

for (const file of files) {
  const content = fs.readFileSync(path.join(dir, file), 'utf8');
  
  // Extract Name
  const nameMatch = content.match(/^- Name:\s*(.*)$/m);
  const name = nameMatch ? nameMatch[1].trim() : 'Unknown';
  
  // Extract Location
  const locMatch = content.match(/^- Location:\s*(.*)$/m);
  const location = locMatch ? locMatch[1].trim() : 'Unknown';
  
  // Extract Error details (content between first ``` and ```)
  const errorMatches = [...content.matchAll(/```([\s\S]*?)```/g)];
  let errorMsg = '';
  if (errorMatches.length > 0) {
    errorMsg = errorMatches[0][1].trim();
  }
  
  reports.push({
    file,
    name,
    location,
    errorMsg
  });
}

fs.writeFileSync('/Users/gp/www/Bubble/.agents/explorer_m7_4/all_failures.json', JSON.stringify(reports, null, 2));
console.log(`Saved ${reports.length} reports to all_failures.json`);
