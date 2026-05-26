const fs = require('fs');
try {
  fs.copyFileSync('C:\\Users\\Maddy\\.gemini\\antigravity\\brain\\fb450d67-e915-40a6-b81f-ef7c1fbbd14e\\media__1778592558228.png', 'c:\\Api Integrated\\Rider_Fixed_20260506\\Rider\\src\\assets\\images\\logo.png');
  console.log('Successfully copied logo');
} catch (err) {
  console.error('Error copying logo:', err);
  process.exit(1);
}
