/* Design Inspector - service worker: the toolbar button opens the side panel; Alt+Shift+I starts the element picker. */
'use strict';
const setup = () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd !== 'pick-element' || !tab || !/^(https?|file):/.test(tab.url || '')) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['lib/extract.js'] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => globalThis.DesignExtract.pick() });
  } catch (e) { /* protected page */ }
});
