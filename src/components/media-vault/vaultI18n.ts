export type VaultLang = 'bn' | 'en';

export interface VaultStrings {
  langToggle: string;
  driveBtn: string;
  subdomainsPlaceholder: string;
  addSubdomainTitle: string;
  lockBtn: string;
  unlockTitle: string;
  setPasswordTitle: string;
  passwordPlaceholder: string;
  createPasswordPlaceholder: string;
  confirmPasswordPlaceholder: string;
  unlockAction: string;
  setAndUnlockAction: string;
  resetPinTitle: string;
  resetPinAction: string;
  switchToUnlockAction: string;
  verifying: string;
  minCharsError: string;
  mismatchError: string;
  // Explorer Toolbar
  navTreeTitle: string;
  quickAccess: string;
  myDrive: string;
  sharedWithMe: string;
  localFolder: string;
  folderTree: string;
  backTitle: string;
  forwardTitle: string;
  upTitle: string;
  refreshTitle: string;
  searchPlaceholder: string;
  filterAll: string;
  filterVideos: string;
  filterImages: string;
  filterFolders: string;
  viewGrid: string;
  viewDetails: string;
  sortLabel: string;
  // Explorer Table Headers
  colName: string;
  colType: string;
  colModified: string;
  colSize: string;
  colDuration: string;
  typeFolder: string;
  typeVideo: string;
  typeImage: string;
  typeAudio: string;
  typeFile: string;
  // Sync & Endpoint Recovery
  endpointBtn: string;
  syncStatusAppsScript: string;
  syncStatusLocal: string;
  applyBtn: string;
  resetBtn: string;
  setupGuideTitle: string;
  tabAppsScript: string;
  copyCodeGs: string;
  copiedCodeGs: string;
  openScriptTab: string;
  appsScriptHintShort: string;
  appsScriptSteps: string[];
  // Empty & Loading
  loadingFolder: string;
  emptyFolder: string;
  endpointEmptyHint: string;
  noSetupYet: string;
  useAppsScriptBtn: string;
  loadMoreBtn: string;
  itemsCount: (n: number) => string;
  foldersCount: (n: number) => string;
  // VLC Player
  vlcStageTitle: string;
  playlistBtn: string;
  playlistEmpty: string;
  prevBtn: string;
  nextBtn: string;
  playBtn: string;
  pauseBtn: string;
  stopBtn: string;
  loopBtn: string;
  muteBtn: string;
  unmuteBtn: string;
  fitContain: string;
  fitCover: string;
  pipBtn: string;
  fullscreenBtn: string;
  openInDrive: string;
  closePlayer: string;
  videoPlaybackWarn: string;
  shortcutsHint: string;
}

export const VAULT_I18N: Record<VaultLang, VaultStrings> = {
  bn: {
    langToggle: 'EN',
    driveBtn: 'ড্রাইভ',
    subdomainsPlaceholder: 'সাবডোমেইন…',
    addSubdomainTitle: 'নতুন *.handsandhead.com সাবডোমেইন যোগ করুন',
    lockBtn: 'লক',
    unlockTitle: 'ভল্ট খুলুন',
    setPasswordTitle: 'নতুন ভল্ট পাসওয়ার্ড দিন',
    passwordPlaceholder: 'পাসওয়ার্ড লিখুন',
    createPasswordPlaceholder: 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)',
    confirmPasswordPlaceholder: 'আবার পাসওয়ার্ড দিন',
    unlockAction: 'খুলুন',
    setAndUnlockAction: 'সেট করে খুলুন',
    resetPinTitle: 'ভল্ট পিন রিসেট করুন',
    resetPinAction: 'রিসেট ভল্ট পিন',
    switchToUnlockAction: 'আগের পাসওয়ার্ডে খুলুন',
    verifying: 'যাচাই হচ্ছে…',
    minCharsError: 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।',
    mismatchError: 'পাসওয়ার্ড দুইটি মেলেনি।',
    navTreeTitle: 'এক্সপ্লোরার',
    quickAccess: 'দ্রুত লিংক',
    myDrive: 'আমার ড্রাইভ',
    sharedWithMe: 'শেয়ার করা',
    localFolder: 'পিসি ফোল্ডার',
    folderTree: 'ফোল্ডার ট্রি',
    backTitle: 'পিছনে (Alt+Left)',
    forwardTitle: 'সামনে (Alt+Right)',
    upTitle: 'উপরের ফোল্ডার (Backspace)',
    refreshTitle: 'রিফ্রেশ করুন',
    searchPlaceholder: 'ফাইল খুঁজুন…',
    filterAll: 'সব',
    filterVideos: 'ভিডিও',
    filterImages: 'ছবি',
    filterFolders: 'ফোল্ডার',
    viewGrid: 'গ্রিড',
    viewDetails: 'তালিকা',
    sortLabel: 'সাজান',
    colName: 'নাম',
    colType: 'ধরন',
    colModified: 'তারিখ',
    colSize: 'সাইজ',
    colDuration: 'সময়',
    typeFolder: 'ফোল্ডার',
    typeVideo: 'ভিডিও',
    typeImage: 'ছবি',
    typeAudio: 'অডিও',
    typeFile: 'ফাইল',
    endpointBtn: 'সিঙ্ক / স্ক্রিপ্ট',
    syncStatusAppsScript: 'Apps Script সিঙ্ক',
    syncStatusLocal: 'লোকাল ফোল্ডার',
    applyBtn: 'চালু করুন',
    resetBtn: 'রিসেট',
    setupGuideTitle: 'Apps Script সিঙ্ক সেটআপ',
    tabAppsScript: 'Apps Script (Code.gs)',
    copyCodeGs: 'Code.gs কপি করুন',
    copiedCodeGs: 'কপি হয়েছে!',
    openScriptTab: 'স্ক্রিপ্ট খুলুন',
    appsScriptHintShort:
      'বর্তমান Apps Script লিংকটি Google লগইন চাচ্ছে বা খালি। নিচের Code.gs কপি করে Deploy -> Anyone দিলে পাসওয়ার্ড ছাড়াই পুরো ড্রাইভ সিঙ্ক হবে।',
    appsScriptSteps: [
      '১. handfilm.ai@gmail.com দিয়ে script.google.com খুলুন।',
      '২. ডানের "Code.gs কপি করুন" বাটনে ক্লিক করে কোডটি পেস্ট ও সেভ করুন।',
      '৩. Deploy > New deployment > Web app নির্বাচন করুন।',
      '৪. Execute as: Me এবং Who has access: Anyone দিয়ে Deploy করে URL পেস্ট করুন।',
    ],
    loadingFolder: 'লোড হচ্ছে…',
    emptyFolder: 'এই ফোল্ডারে কোনো ফাইল নেই',
    endpointEmptyHint: 'লিংক ঠিক আছে, কিন্তু ড্রাইভ ফাইল এখনো আসেনি। নিচের সহজ সেটআপ দেখুন:',
    noSetupYet: 'আপনার handfilm.ai@gmail.com ড্রাইভ সংযোগ করতে Apps Script অথবা পিসি ফোল্ডার ব্যবহার করুন।',
    useAppsScriptBtn: 'Apps Script সেটআপ',
    loadMoreBtn: 'আরও লোড করুন',
    itemsCount: (n: number) => `${n}টি আইটেম`,
    foldersCount: (n: number) => `${n}টি ফোল্ডার`,
    vlcStageTitle: 'ভিএলসি প্লেয়ার',
    playlistBtn: 'প্লেলিস্ট',
    playlistEmpty: 'এই ফোল্ডারে কোনো প্লে করার ফাইল নেই',
    prevBtn: 'আগেরটি',
    nextBtn: 'পরেরটি',
    playBtn: 'প্লে',
    pauseBtn: 'বিরতি',
    stopBtn: 'বন্ধ',
    loopBtn: 'লুপ',
    muteBtn: 'মিউট',
    unmuteBtn: 'সাউন্ড',
    fitContain: 'ফিট',
    fitCover: 'জুম',
    pipBtn: 'PiP',
    fullscreenBtn: 'ফুলস্ক্রিন',
    openInDrive: 'Drive-এ খুলুন',
    closePlayer: 'প্লেয়ার বন্ধ',
    videoPlaybackWarn:
      'সরাসরি ব্রাউজারে এই ড্রাইভ ভিডিও প্লে আটকেছে (পারমিশন বা বড় ফাইল)। "Drive-এ খুলুন" চাপুন অথবা R2 স্ট্রিম ব্যবহার করুন।',
    shortcutsHint: 'Space: প্লে · ←/→: ±10s · Shift+←/→: ±60s · N/P: পরের/আগের · [ / ]: গতি · M: মিউট · F: ফুলস্ক্রিন',
  },
  en: {
    langToggle: 'বাংলা',
    driveBtn: 'Drive',
    subdomainsPlaceholder: 'Subdomains…',
    addSubdomainTitle: 'Add custom *.handsandhead.com host',
    lockBtn: 'Lock',
    unlockTitle: 'Unlock Media Vault',
    setPasswordTitle: 'Set Vault Password',
    passwordPlaceholder: 'Enter vault password',
    createPasswordPlaceholder: 'Create password (min 6 chars)',
    confirmPasswordPlaceholder: 'Confirm vault password',
    unlockAction: 'Unlock',
    setAndUnlockAction: 'Set Password & Unlock',
    resetPinTitle: 'Reset Vault PIN',
    resetPinAction: 'Reset Vault PIN',
    switchToUnlockAction: 'Back to Unlock',
    verifying: 'Verifying…',
    minCharsError: 'Minimum 6 characters required.',
    mismatchError: 'Passwords do not match.',
    navTreeTitle: 'Explorer',
    quickAccess: 'Quick Access',
    myDrive: 'My Drive',
    sharedWithMe: 'Shared with me',
    localFolder: 'Local Folder',
    folderTree: 'Folders',
    backTitle: 'Back (Alt+Left)',
    forwardTitle: 'Forward (Alt+Right)',
    upTitle: 'Up One Level (Backspace)',
    refreshTitle: 'Refresh Folder',
    searchPlaceholder: 'Search folder…',
    filterAll: 'All',
    filterVideos: 'Videos',
    filterImages: 'Images',
    filterFolders: 'Folders',
    viewGrid: 'Grid',
    viewDetails: 'Details',
    sortLabel: 'Sort',
    colName: 'Name',
    colType: 'Type',
    colModified: 'Modified',
    colSize: 'Size',
    colDuration: 'Length',
    typeFolder: 'Folder',
    typeVideo: 'Video',
    typeImage: 'Image',
    typeAudio: 'Audio',
    typeFile: 'File',
    endpointBtn: 'Sync / Script',
    syncStatusAppsScript: 'Apps Script Sync',
    syncStatusLocal: 'Local Folder',
    applyBtn: 'Apply',
    resetBtn: 'Reset',
    setupGuideTitle: 'Apps Script Sync Setup',
    tabAppsScript: 'Apps Script (Code.gs)',
    copyCodeGs: 'Copy Code.gs',
    copiedCodeGs: 'Copied!',
    openScriptTab: 'Open Script',
    appsScriptHintShort:
      'Your Apps Script endpoint returned a login page or empty folder. Paste the Code.gs below and deploy as "Anyone" to sync immediately.',
    appsScriptSteps: [
      '1. Open script.google.com signed in as handfilm.ai@gmail.com.',
      '2. Click "Copy Code.gs", paste into Code.gs, and save.',
      '3. Click Deploy > New deployment > Web app.',
      '4. Set Execute as: Me and Who has access: Anyone, deploy, and paste the /exec URL.',
    ],
    loadingFolder: 'Loading…',
    emptyFolder: 'Folder is empty',
    endpointEmptyHint: 'Connected, no items returned yet. Check quick setup below:',
    noSetupYet: 'Configure Apps Script or open a Local Folder to browse your real media.',
    useAppsScriptBtn: 'Apps Script Setup',
    loadMoreBtn: 'Load More',
    itemsCount: (n: number) => `${n} items`,
    foldersCount: (n: number) => `${n} folders`,
    vlcStageTitle: 'VLC Player',
    playlistBtn: 'Playlist',
    playlistEmpty: 'No playable media in this folder',
    prevBtn: 'Prev',
    nextBtn: 'Next',
    playBtn: 'Play',
    pauseBtn: 'Pause',
    stopBtn: 'Stop',
    loopBtn: 'Loop',
    muteBtn: 'Mute',
    unmuteBtn: 'Sound',
    fitContain: 'Contain',
    fitCover: 'Fill',
    pipBtn: 'PiP',
    fullscreenBtn: 'Fullscreen',
    openInDrive: 'Open in Drive',
    closePlayer: 'Close Player',
    videoPlaybackWarn:
      'Direct browser playback was blocked for this Drive file. Open in Drive or switch to an R2 streaming host.',
    shortcutsHint: 'Space: Play · ←/→: ±10s · Shift+←/→: ±60s · N/P: Next/Prev · [ / ]: Speed · M: Mute · F: Fullscreen',
  },
};

export const RECOMMENDED_APPS_SCRIPT_CODE = `// Google Apps Script Web App for handfilm.ai@gmail.com Drive Vault
// 1) Open https://script.google.com as handfilm.ai@gmail.com
// 2) Paste into Code.gs & Save
// 3) Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone

const VAULT_KEY = ""; // Optional secret key; match "?key=" in the Vault UI if set

function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  if (VAULT_KEY && String(p.key || "") !== VAULT_KEY) {
    return jsonOut({ ok: false, error: "Invalid vault key" });
  }

  var folderId = String(p.folderId || "root").trim();
  var q = String(p.q || "").trim().toLowerCase();
  var folder = folderId === "root"
    ? DriveApp.getRootFolder()
    : DriveApp.getFolderById(folderId);

  var folders = [];
  var folderIter = folder.getFolders();
  while (folderIter.hasNext()) {
    var sub = folderIter.next();
    var subName = sub.getName();
    if (!q || subName.toLowerCase().indexOf(q) !== -1) {
      folders.push({
        id: sub.getId(),
        name: subName,
        mimeType: "application/vnd.google-apps.folder",
        modifiedTime: sub.getLastUpdated().toISOString(),
        isFolder: true
      });
    }
  }

  var files = [];
  var fileIter = folder.getFiles();
  while (fileIter.hasNext()) {
    var f = fileIter.next();
    var fName = f.getName();
    if (!q || fName.toLowerCase().indexOf(q) !== -1) {
      var id = f.getId();
      var mime = f.getMimeType() || "application/octet-stream";
      files.push({
        id: id,
        name: fName,
        mimeType: mime,
        sizeBytes: f.getSize(),
        modifiedTime: f.getLastUpdated().toISOString(),
        thumbnailLink: "https://drive.google.com/thumbnail?id=" + id + "&sz=w1200",
        directStreamUrl: mime.indexOf("image/") === 0
          ? "https://drive.google.com/thumbnail?id=" + id + "&sz=w1600"
          : "https://drive.google.com/uc?export=download&id=" + id,
        webViewLink: f.getUrl(),
        isFolder: false
      });
    }
  }

  return jsonOut({
    ok: true,
    folderId: folder.getId(),
    folderName: folder.getName(),
    folders: folders,
    files: files
  });
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
