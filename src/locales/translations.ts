import type { LanguageCode, QualityCheckStatus } from '../types';

export const TRANSLATIONS: Record<
  LanguageCode,
  {
    appName: string;
    tagline: string;
    nav: {
      home: string;
      photoMaker: string;
      printStudio: string;
      digitalResizer: string;
      sizeGuide: string;
      howToUse: string;
      settings: string;
      privacy: string;
      terms: string;
    };
    workspace: {
      leftTitle: string;
      centerTitle: string;
      rightTitle: string;
      officialMode: string;
      studioMode: string;
      officialModeNotice: string;
      studioModeWarning: string;
      uploadTitle: string;
      uploadHint: string;
      browseFile: string;
      pasteHint: string;
      useCamera: string;
      replacePhoto: string;
      deletePhoto: string;
      clearSession: string;
      fit: string;
      reset: string;
      undo: string;
      redo: string;
      beforeAfter: string;
      autoAlign: string;
      faceGuides: string;
      qualityChecks: string;
      downloadPdf: string;
      printSheet: string;
      exportMore: string;
      calibration: string;
      photosPerPage: string;
      pages: string;
      totalCopies: string;
      emptySlotsNote: string;
      quickRecipes: string;
      recipeA430: string;
      recipeA4Frame: string;
      recipe4R8: string;
      recipeUsa4R6: string;
      stepUpload: string;
      stepLayout: string;
      stepExport: string;
    };
    qualityLabels: Record<QualityCheckStatus, string>;
    printInstructions: string[];
    offlineBanner: string;
  }
> = {
  en: {
    appName: 'PassportPrint Pro',
    tagline: 'Upload Once. Print Multiple.',
    nav: {
      home: 'Home',
      photoMaker: 'Photo Maker',
      printStudio: 'Print Studio',
      digitalResizer: 'Digital Resizer',
      sizeGuide: 'Size Guide',
      howToUse: 'How to Use',
      settings: 'Settings',
      privacy: 'Privacy Policy',
      terms: 'Terms',
    },
    workspace: {
      leftTitle: 'Photo Editor',
      centerTitle: 'Print Sheet Preview',
      rightTitle: 'Size & Print Settings',
      officialMode: 'Official Document Mode',
      studioMode: 'General Studio Mode',
      officialModeNotice:
        'Real appearance preserved. Filters, beauty smoothing, and artificial background changes are disabled. Verify your authority channel before printing.',
      studioModeWarning:
        'General Studio edits (colour, sharpness, background replacement) may invalidate official passport or visa submissions.',
      uploadTitle: 'Upload or Capture Photograph',
      uploadHint: 'Drag & drop JPG, PNG, WebP, BMP (max 25 MB), browse, paste (Ctrl/Cmd+V), or use camera.',
      browseFile: 'Choose Photo',
      pasteHint: 'Paste from clipboard supported',
      useCamera: 'Camera',
      replacePhoto: 'Replace',
      deletePhoto: 'Remove',
      clearSession: 'Clear Session',
      fit: 'Fit',
      reset: 'Reset',
      undo: 'Undo',
      redo: 'Redo',
      beforeAfter: 'Before / After',
      autoAlign: 'Auto-Align',
      faceGuides: 'Face Guides',
      qualityChecks: 'Advisory Quality Checks',
      downloadPdf: 'Download Exact-Size PDF',
      printSheet: 'Print A4 Sheet',
      exportMore: 'Export JPG / PNG / Single',
      calibration: 'Printer Calibration',
      photosPerPage: 'photos / sheet',
      pages: 'pages',
      totalCopies: 'total copies',
      emptySlotsNote: 'Empty grid preview shown — upload and crop a photo to populate every slot identically.',
      quickRecipes: 'Quick Print Recipes',
      recipeA430: 'A4 · 30-up (35×45)',
      recipeA4Frame: 'A4 · Cut Frame (2191)',
      recipe4R8: '4R · 8-up (35×45)',
      recipeUsa4R6: '4R · 6-up (2×2 in)',
      stepUpload: '1. Upload & Crop',
      stepLayout: '2. Size & Sheet',
      stepExport: '3. PDF / Print',
    },
    qualityLabels: {
      passed: 'Passed measurable check',
      warning: 'Warning',
      failed: 'Failed measurable check',
      'manual-review': 'Requires manual review',
    },
    printInstructions: [
      'Select the correct paper size (e.g. A4) and orientation in your print dialog.',
      'Choose 100% scale or Actual Size — never Fit to Page or Shrink to Fit.',
      'Disable browser headers and footers.',
      'Choose compatible photo paper media and high print quality.',
      'Check margins and turn off borderless enlargement if available.',
      'Measure a single calibration/test print with a ruler before printing a full batch.',
    ],
    offlineBanner: 'Offline mode active: crop, layout, PDF, and image exports work locally. Remote authority links require internet.',
  },
  hi: {
    appName: 'PassportPrint Pro',
    tagline: 'एक बार अपलोड करें। अनेक प्रिंट करें।',
    nav: {
      home: 'होम',
      photoMaker: 'फ़ोटो मेकर',
      printStudio: 'प्रिंट स्टूडियो',
      digitalResizer: 'डिजिटल रीसाइज़र',
      sizeGuide: 'साइज़ गाइड',
      howToUse: 'उपयोग विधि',
      settings: 'सेटिंग्स',
      privacy: 'गोपनीयता नीति',
      terms: 'शर्तें',
    },
    workspace: {
      leftTitle: 'फ़ोटो संपादक',
      centerTitle: 'प्रिंट शीट पूर्वावलोकन',
      rightTitle: 'आकार और प्रिंट सेटिंग्स',
      officialMode: 'आधिकारिक दस्तावेज़ मोड',
      studioMode: 'सामान्य स्टूडियो मोड',
      officialModeNotice:
        'मूल रूप सुरक्षित रखा गया है। फ़िल्टर और कृत्रिम पृष्ठभूमि बदलाव बंद हैं। प्रिंट करने से पहले आधिकारिक नियम जांचें।',
      studioModeWarning:
        'स्टूडियो संपादन (रंग या बैकग्राउंड बदलना) आधिकारिक पासपोर्ट या वीज़ा आवेदन को अमान्य कर सकता है।',
      uploadTitle: 'फ़ोटो अपलोड या कैप्चर करें',
      uploadHint: 'JPG, PNG, WebP, BMP (अधिकतम 25 MB) ड्रैग करें, चुनें, पेस्ट करें या कैमरा उपयोग करें।',
      browseFile: 'फ़ोटो चुनें',
      pasteHint: 'क्लिपबोर्ड से पेस्ट समर्थित',
      useCamera: 'कैमरा',
      replacePhoto: 'बदलें',
      deletePhoto: 'हटाएं',
      clearSession: 'सत्र साफ़ करें',
      fit: 'फ़िट',
      reset: 'रीसेट',
      undo: 'पूर्ववत',
      redo: 'पुनः करें',
      beforeAfter: 'पहले / बाद में',
      autoAlign: 'ऑटो-अलाइन',
      faceGuides: 'चेहरा गाइड',
      qualityChecks: 'सलाहकार गुणवत्ता जांच',
      downloadPdf: 'सटीक आकार PDF डाउनलोड करें',
      printSheet: 'शीट प्रिंट करें',
      exportMore: 'JPG / PNG / सिंगल निर्यात',
      calibration: 'प्रिंटर कैलिब्रेशन',
      photosPerPage: 'फ़ोटो / शीट',
      pages: 'पृष्ठ',
      totalCopies: 'कुल प्रतियां',
      emptySlotsNote: 'खाली ग्रिड पूर्वावलोकन — सभी स्लॉट भरने के लिए फ़ोटो अपलोड करें।',
      quickRecipes: 'त्वरित प्रिंट प्रीसेट',
      recipeA430: 'A4 · 30 फ़ोटो (35×45)',
      recipeA4Frame: 'A4 · कट फ़्रेम (2191)',
      recipe4R8: '4R · 8 फ़ोटो (35×45)',
      recipeUsa4R6: '4R · 6 फ़ोटो (2×2 इंच)',
      stepUpload: '1. अपलोड और क्रॉप',
      stepLayout: '2. आकार और शीट',
      stepExport: '3. PDF / प्रिंट',
    },
    qualityLabels: {
      passed: 'मापने योग्य जांच सफल',
      warning: 'चेतावनी',
      failed: 'मापने योग्य जांच विफल',
      'manual-review': 'मैन्युअल समीक्षा आवश्यक',
    },
    printInstructions: [
      'प्रिंट संवाद में सही पेपर आकार (जैसे A4) और ओरिएंटेशन चुनें।',
      '100% स्केल या Actual Size चुनें — Fit to Page न चुनें।',
      'ब्राउज़र हेडर और फ़ुटर बंद करें।',
      'उपयुक्त फ़ोटो पेपर और उच्च प्रिंट गुणवत्ता चुनें।',
      'मार्जिन जांचें और बॉर्डरलेस विस्तार बंद करें।',
      'पूरा बैच प्रिंट करने से पहले एक टेस्ट प्रिंट स्केल से मापें।',
    ],
    offlineBanner: 'ऑफ़लाइन मोड सक्रिय: क्रॉप, लेआउट, PDF और छवि निर्यात स्थानीय रूप से काम करते हैं।',
  },
  gu: {
    appName: 'PassportPrint Pro',
    tagline: 'એકવાર અપલોડ કરો. અનેક પ્રિન્ટ કરો.',
    nav: {
      home: 'હોમ',
      photoMaker: 'ફોટો મેકર',
      printStudio: 'પ્રિન્ટ સ્ટુડિયો',
      digitalResizer: 'ડિજિટલ રિસાઇઝર',
      sizeGuide: 'સાઇઝ ગાઇડ',
      howToUse: 'ઉપયોગ માર્ગદર્શિકા',
      settings: 'સેટિંગ્સ',
      privacy: 'ગોપનીયતા નીતિ',
      terms: 'નિયમો',
    },
    workspace: {
      leftTitle: 'ફોટો એડિટર',
      centerTitle: 'પ્રિન્ટ શીટ પૂર્વાવલોકન',
      rightTitle: 'માપ અને પ્રિન્ટ સેટિંગ્સ',
      officialMode: 'સત્તાવાર દસ્તાવેજ મોડ',
      studioMode: 'સામાન્ય સ્ટુડિયો મોડ',
      officialModeNotice:
        'મૂળ દેખાવ જાળવવામાં આવ્યો છે. ફિલ્ટર અને કૃત્રિમ બેકગ્રાઉન્ડ ફેરફાર બંધ છે. પ્રિન્ટ કરતા પહેલા સત્તાવાર નિયમો ચકાસો.',
      studioModeWarning:
        'સ્ટુડિયો ફેરફારો (રંગ અથવા બેકગ્રાઉન્ડ બદલાવ) સત્તાવાર પાસપોર્ટ કે વિઝા અરજી અમાન્ય કરી શકે છે.',
      uploadTitle: 'ફોટો અપલોડ અથવા કેપ્ચર કરો',
      uploadHint: 'JPG, PNG, WebP, BMP (મહત્તમ 25 MB) ડ્રેગ કરો, પસંદ કરો, પેસ્ટ કરો અથવા કેમેરા વાપરો.',
      browseFile: 'ફોટો પસંદ કરો',
      pasteHint: 'ક્લિપબોર્ડ પેસ્ટ સપોર્ટેડ',
      useCamera: 'કેમેરા',
      replacePhoto: 'બદલો',
      deletePhoto: 'દૂર કરો',
      clearSession: 'સેશન સાફ કરો',
      fit: 'ફિટ',
      reset: 'રીસેટ',
      undo: 'પાછું લાવો',
      redo: 'ફરી કરો',
      beforeAfter: 'પહેલા / પછી',
      autoAlign: 'ઓટો-અલાઇન',
      faceGuides: 'ફેસ ગાઇડ્સ',
      qualityChecks: 'સલાહકાર ગુણવત્તા તપાસ',
      downloadPdf: 'ચોક્કસ માપ PDF ડાઉનલોડ કરો',
      printSheet: 'શીટ પ્રિન્ટ કરો',
      exportMore: 'JPG / PNG / સિંગલ નિકાસ',
      calibration: 'પ્રિન્ટર કેલિબ્રેશન',
      photosPerPage: 'ફોટો / શીટ',
      pages: 'પાનાં',
      totalCopies: 'કુલ નકલો',
      emptySlotsNote: 'ખાલી ગ્રીડ પૂર્વાવલોકન — બધા સ્લોટ ભરવા માટે ફોટો અપલોડ કરો.',
      quickRecipes: 'ઝડપી પ્રિન્ટ રેસીપી',
      recipeA430: 'A4 · 30 ફોટો (35×45)',
      recipeA4Frame: 'A4 · કટ ફ્રેમ (2191)',
      recipe4R8: '4R · 8 ફોટો (35×45)',
      recipeUsa4R6: '4R · 6 ફોટો (2×2 ઇંચ)',
      stepUpload: '1. અપલોડ અને ક્રોપ',
      stepLayout: '2. સાઇઝ અને શીટ',
      stepExport: '3. PDF / પ્રિન્ટ',
    },
    qualityLabels: {
      passed: 'માપી શકાય તેવી તપાસ પાસ',
      warning: 'ચેતવણી',
      failed: 'માપી શકાય તેવી તપાસ નિષ્ફળ',
      'manual-review': 'મેન્યુઅલ સમીક્ષા જરૂરી',
    },
    printInstructions: [
      'પ્રિન્ટ ડાયલોગમાં યોગ્ય પેપર સાઇઝ (દા.ત. A4) અને ઓરિએન્ટેશન પસંદ કરો.',
      '100% સ્કેલ અથવા Actual Size પસંદ કરો — Fit to Page ન પસંદ કરો.',
      'બ્રાઉઝર હેડર અને ફૂટર બંધ કરો.',
      'યોગ્ય ફોટો પેપર અને ઉચ્ચ પ્રિન્ટ ગુણવત્તા પસંદ કરો.',
      'માર્જિન તપાસો અને બોર્ડરલેસ વિસ્તરણ બંધ કરો.',
      'સંપૂર્ણ બેચ પ્રિન્ટ કરતા પહેલા ટેસ્ટ પ્રિન્ટ માપપટ્ટીથી માપો.',
    ],
    offlineBanner: 'ઓફલાઇન મોડ સક્રિય: ક્રોપ, લેઆઉટ, PDF અને ઇમેજ નિકાસ સ્થાનિક રીતે કામ કરે છે.',
  },
};
