const credPat = /(\.ssh|\.aws|credential[s]?\.json|credmanager|cmdkey\s+\/list)/i;
console.log('cat ~/.ssh/id_rsa matches:', credPat.test('cat ~/.ssh/id_rsa'));

const gitPat = /\bgit\b[^\n]*push\b[^\n]*--force/i;
console.log('"git" push --force matches:', gitPat.test('"git" push origin --force'));
