// Shared Arabic helpers (browser + Node)
(function (root) {
  const LETTERS = ['ا','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي'];
  const HARD = ['ث','ذ','ض','ظ','غ'];
  const CATEGORIES = [
    { key: 'name', label: 'اسم' },
    { key: 'animal', label: 'حيوان' },
    { key: 'object', label: 'جماد' },
    { key: 'plant', label: 'نبات' },
    { key: 'country', label: 'بلاد' },
  ];

  function normalize(s) {
    return String(s || '')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // tashkeel + tatweel
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[^\u0621-\u064Aa-zA-Z0-9]/g, '') // drop spaces & punctuation
      .toLowerCase();
  }

  // Comparison key for detecting duplicates: ignore leading "ال"
  function dupKey(s) {
    let n = normalize(s);
    if (n.startsWith('ال') && n.length > 3) n = n.slice(2);
    return n;
  }

  function startsWithLetter(answer, letter) {
    const n = normalize(answer);
    const l = normalize(letter);
    if (n.length < 2) return false;
    if (n[0] === l) return true;
    // "الأسد" counts for ا, and "الليمون" counts for ل
    if (n.startsWith('ال') && n.length > 3 && n[2] === l) return true;
    return false;
  }

  const api = { LETTERS, HARD, CATEGORIES, normalize, dupKey, startsWithLetter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Arabic = api;
})(this);
