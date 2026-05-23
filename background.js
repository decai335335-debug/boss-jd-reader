// background.js - 后台服务脚本

// 安装时初始化
chrome.runtime.onInstalled.addListener(() => {
    console.log('Boss直聘JD收集器已安装');
});

// 监听标签页更新
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && 
        tab.url && 
        tab.url.includes('zhipin.com') && 
        tab.url.includes('job_detail')) {
        console.log('检测到Boss直聘JD页面:', tab.url);
    }
});

// 提供调试信息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'debug') {
        console.log('Debug info requested');
        sendResponse({ status: 'ok', version: '1.0' });
    }
    return true;
});
