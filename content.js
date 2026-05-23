// content.js - 最终优化版，带调试功能

// 解锁复制限制
function unlockCopy() {
    console.log('[BOSS插件] 开始解锁复制功能...');
    
    // 1. 解锁整个页面
    document.body.style.userSelect = 'auto';
    document.body.style.webkitUserSelect = 'auto';
    document.oncopy = null;
    document.oncut = null;
    document.onpaste = null;
    document.oncontextmenu = null;
    
    // 2. 解锁所有元素
    var allElems = document.querySelectorAll('*');
    var count = 0;
    for (var i = 0; i < allElems.length; i++) {
        var elem = allElems[i];
        if (elem.style.userSelect === 'none' || 
            elem.style.webkitUserSelect === 'none' ||
            getComputedStyle(elem).userSelect === 'none') {
            elem.style.userSelect = 'auto';
            elem.style.webkitUserSelect = 'auto';
            elem.oncopy = null;
            elem.oncontextmenu = null;
            count++;
        }
    }
    console.log('[BOSS插件] 已解锁 ' + count + ' 个元素');
    
    // 3. 移除可能阻止复制的事件监听器
    ['copy', 'cut', 'paste', 'contextmenu', 'selectstart'].forEach(function(eventType) {
        document.addEventListener(eventType, function(e) {
            e.stopPropagation();
        }, true);
    });
    
    // 4. 添加视觉提示
    if (!document.getElementById('unlock-notice')) {
        var notice = document.createElement('div');
        notice.id = 'unlock-notice';
        notice.textContent = '✅ 复制已解锁，可以自由选择文本了！';
        notice.style.cssText = 'position:fixed;top:10px;right:10px;background:#4CAF50;color:white;padding:10px 15px;border-radius:5px;z-index:99999;font-size:14px;box-shadow:0 2px 10px rgba(0,0,0,0.3);';
        document.body.appendChild(notice);
        setTimeout(function() { notice.remove(); }, 3000);
    }
    
    return true;
}

// 提取JD信息 - 最终优化版
function extractJDInfo() {
    console.log('[BOSS插件] 开始提取JD信息...');
    
    var data = {};
    
    // 1. 提取并清理标题（修复：移除所有后缀）
    // 方法1: 从 document.title 提取，移除所有后缀
    var titleFromPage = document.title;
    
    // 移除所有可能的后缀模式
    var suffixPatterns = [
        /\s*[-_]\s*Boss直聘.*$/i,
        /\s*[-_]\s*BOSS直聘.*$/i,
        /\s*[-_]\s*腾讯招聘.*$/i,
        /\s*招聘.*$/i,
        /\s*[-_]\s*招聘.*$/i
    ];
    
    for (var si = 0; si < suffixPatterns.length; si++) {
        titleFromPage = titleFromPage.replace(suffixPatterns[si], '');
    }
    
    data.title = titleFromPage
        .replace(/[「」《》【】()（）·]/g, '')  // 移除特殊符号
        .replace(/\s+/g, ' ')                 // 合并多个空格
        .trim();
    
    console.log('[BOSS插件] 从document.title提取的标题:', data.title);
    
    // 方法2: 如果标题太短或看起来不完整，尝试从H1标签获取
    if (data.title.length < 5 || data.title.indexOf('招聘') >= 0) {
        var h1Selectors = ['h1', '.job-name', '.title', '.position-name', '[class*="title"]', '[class*="name"]'];
        
        for (var ti = 0; ti < h1Selectors.length; ti++) {
            var h1Elem = document.querySelector(h1Selectors[ti]);
            if (h1Elem && h1Elem.innerText && h1Elem.innerText.trim().length > data.title.length) {
                var h1Text = h1Elem.innerText.trim();
                // 移除特殊符号
                h1Text = h1Text.replace(/[「」《》【】()（）·]/g, '').trim();
                if (h1Text.length > 5) {
                    data.title = h1Text;
                    console.log('[BOSS插件] 从H1标签提取的标题:', data.title);
                    break;
                }
            }
        }
    }
    
    // 方法3: 如果还是不完整，尝试从页面文本的前几行查找完整标题
    if (data.title.length < 10) {
        var pageText = document.body.innerText;
        var lines = pageText.split('\n');
        for (var tl = 0; tl < 10 && tl < lines.length; tl++) {
            var line = lines[tl].trim();
            // 标题通常是页面最顶部的大字号文本，长度在10-50字符之间
            if (line.length >= 10 && line.length <= 50 && 
                line.indexOf('招聘') < 0 && line.indexOf('Boss') < 0) {
                data.title = line.replace(/[「」《》【】()（）·]/g, '').trim();
                console.log('[BOSS插件] 从页面文本提取的标题:', data.title);
                break;
            }
        }
    }
    
    data.url = window.location.href;
    console.log('[BOSS插件] 职位标题:', data.title);
    
    // 2. 获取页面文本（用于分析）
    var pageText = document.body.innerText;
    var lines = pageText.split('\n');
    console.log('[BOSS插件] 页面总行数:', lines.length);
    
    // 3. 提取公司名 - 多方法
    data.company = extractCompanyName(lines);
    console.log('[BOSS插件] 公司名称:', data.company);
    
    // 4. 提取融资阶段
    data.funding = extractFundingStage();
    console.log('[BOSS插件] 融资阶段:', data.funding);
    
    // 5. 提取公司规模
    data.companySize = extractCompanySize();
    console.log('[BOSS插件] 公司规模:', data.companySize);
    
    // 6. 提取薪资
    data.salary = extractSalary(lines);
    console.log('[BOSS插件] 薪资范围:', data.salary);
    
    // 7. 提取地点
    data.location = extractLocation(lines);
    console.log('[BOSS插件] 工作地点:', data.location);
    
    // 8. 提取职位描述
    data.description = extractJobDescription(lines);
    console.log('[BOSS插件] 职位描述长度:', data.description.length);
    
    return data;
}

// 提取公司名（优先右侧公司基本信息卡片）
function extractCompanyName(lines) {
    // 需要排除的文本
    var excludeTexts = ['首页', 'Boss直聘', 'BOSS直聘', '华品博睿', '我的', '消息', '职位', '简历', '推荐', '搜索', '登录', '注册', '公司基本信息', '查看全部职位', '查看所有职位'];
    
    // 方法1: 从右侧"公司基本信息"区域提取（最可靠）
    var siderSelectors = ['.sider-company', '.job-sider', '[class*="sider-company"]'];
    for (var s = 0; s < siderSelectors.length; s++) {
        var siderElem = document.querySelector(siderSelectors[s]);
        if (siderElem && siderElem.innerText) {
            var siderLines = siderElem.innerText.split('\n');
            for (var sl = 0; sl < siderLines.length; sl++) {
                var line = siderLines[sl].trim();
                if (!line) continue;
                // 跳过"公司基本信息"、"天使轮"、"0-20人"等非公司名行
                var isExcluded = false;
                for (var e = 0; e < excludeTexts.length; e++) {
                    if (line === excludeTexts[e]) { isExcluded = true; break; }
                }
                if (isExcluded) continue;
                // 跳过融资阶段（天使轮/A轮/B轮等）、人数（0-20人等）、行业标签
                if (/^[A-Z]?轮$/.test(line)) continue;
                if (/^\d+-?\d*人$/.test(line)) continue;
                if (line.length < 2 || line.length > 30) continue;
                // "公司基本信息"之后的第一个有效行就是公司名
                if (siderLines.some(function(l) { return l.trim() === '公司基本信息'; })) {
                    var foundHeader = false;
                    for (var fl = 0; fl < siderLines.length; fl++) {
                        if (siderLines[fl].trim() === '公司基本信息') { foundHeader = true; continue; }
                        if (foundHeader && siderLines[fl].trim()) {
                            var candidate = siderLines[fl].trim();
                            // 跳过排除词
                            var skipCandidate = false;
                            for (var e2 = 0; e2 < excludeTexts.length; e2++) {
                                if (candidate === excludeTexts[e2]) { skipCandidate = true; break; }
                            }
                            if (/^[A-Z]?轮$/.test(candidate)) skipCandidate = true;
                            if (/^\d+-?\d*人$/.test(candidate)) skipCandidate = true;
                            if (!skipCandidate && candidate.length >= 2 && candidate.length <= 30) {
                                console.log('[BOSS插件] 公司名（方法1-公司基本信息卡片）:', candidate);
                                return candidate;
                            }
                        }
                    }
                }
            }
        }
    }
    
    // 方法2: 从右侧sider中的 /gongsi/ 链接提取（公司详情页链接的文字）
    var siderElem2 = document.querySelector('.sider-company') || document.querySelector('.job-sider');
    if (siderElem2) {
        var gongsiLinks = siderElem2.querySelectorAll('a[href*="/gongsi/"]');
        for (var g = 0; g < gongsiLinks.length; g++) {
            var linkText = gongsiLinks[g].innerText.trim().split('\n')[0].trim();
            if (linkText && linkText.length >= 2 && linkText.length <= 30 &&
                linkText !== '公司' && linkText !== '查看全部职位' && linkText !== '查看所有职位' &&
                linkText.indexOf('招聘') < 0) {
                console.log('[BOSS插件] 公司名（方法2-sider链接）:', linkText);
                return linkText;
            }
        }
    }
    
    // 方法3: 从页面所有 /gongsi/ 链接中找（优先选公司详情页链接，非搜索/导航链接）
    var allGongsiLinks = document.querySelectorAll('a[href*="/gongsi/"]');
    for (var g2 = 0; g2 < allGongsiLinks.length; g2++) {
        var gLink = allGongsiLinks[g2];
        var gHref = gLink.href || '';
        var gText = gLink.innerText.trim().split('\n')[0].trim();
        // 排除导航链接（href以/gongsi/结尾的是导航，有具体ID的才是公司详情）
        if (gHref.match(/\/gongsi\/[a-f0-9]/) && gText && gText.length >= 2 && gText.length <= 30 &&
            gText !== '公司' && gText !== '查看全部职位' && gText !== '查看所有职位' &&
            gText !== '查看全部' && gText.indexOf('招聘') < 0) {
            console.log('[BOSS插件] 公司名（方法3-公司链接）:', gText);
            return gText;
        }
    }
    
    // 方法4: 通用DOM选择器（排除 .similar-job-company 区域的选择器）
    var selectors = [
        '.company-name a',
        '.company-name',
        '.job-company .name a',
        '.job-company .name',
        '.business-name',
        '.company-brand',
        '.info-primary .name'
    ];
    
    for (var i = 0; i < selectors.length; i++) {
        var elem = document.querySelector(selectors[i]);
        if (elem && elem.innerText) {
            var text = elem.innerText.trim().split('\n')[0].trim();
            // 排除在相似职位区域的元素
            var parentSimilar = elem.closest('.similar-job-company, .similar-job, [class*="similar"]');
            if (parentSimilar) continue;
            
            var isExcluded3 = false;
            for (var e3 = 0; e3 < excludeTexts.length; e3++) {
                if (text === excludeTexts[e3] || text.indexOf(excludeTexts[e3]) >= 0) { isExcluded3 = true; break; }
            }
            if (!isExcluded3 && text.length >= 2 && text.length <= 30) {
                console.log('[BOSS插件] 公司名（方法4-选择器 ' + selectors[i] + '）:', text);
                return text;
            }
        }
    }
    
    return '未知公司';
}

// 提取融资阶段（从右侧公司基本信息卡片）
function extractFundingStage() {
    var siderSelectors = ['.sider-company', '.job-sider', '[class*="sider-company"]'];
    var fundingKeywords = ['未融资', '天使轮', 'A轮', 'A+轮', 'B轮', 'B+轮', 'C轮', 'C+轮', 'D轮', 'D+轮', 'E轮', 'F轮', 'F轮以后', '已上市', '不需要融资'];
    
    for (var s = 0; s < siderSelectors.length; s++) {
        var elem = document.querySelector(siderSelectors[s]);
        if (elem && elem.innerText) {
            var siderLines = elem.innerText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
            for (var l = 0; l < siderLines.length; l++) {
                var line = siderLines[l].trim();
                for (var f = 0; f < fundingKeywords.length; f++) {
                    if (line === fundingKeywords[f]) {
                        console.log('[BOSS插件] 融资阶段:', fundingKeywords[f]);
                        return fundingKeywords[f];
                    }
                }
            }
        }
    }
    return '未知';
}

// 提取公司规模（从右侧公司基本信息卡片）
function extractCompanySize() {
    var siderSelectors = ['.sider-company', '.job-sider', '[class*="sider-company"]'];
    
    for (var s = 0; s < siderSelectors.length; s++) {
        var elem = document.querySelector(siderSelectors[s]);
        if (elem && elem.innerText) {
            // 兼容 Windows 换行符
            var siderLines = elem.innerText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
            for (var l = 0; l < siderLines.length; l++) {
                var line = siderLines[l].trim();
                // 匹配 "0-20人"、"20-99人"、"100-499人"、"1000-9999人"、"10000人以上"、"少于15人" 等格式
                var match = line.match(/^\d+\s*[-~至]\s*\d*\s*(以上)?人$|^\d+(以上)?人$|^少于\d+人$/);
                if (match) {
                    console.log('[BOSS插件] 公司规模:', line);
                    return line;
                }
            }
        }
    }
    return '未知';
}

// 提取薪资
function extractSalary(lines) {
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        var match = line.match(/\d+[-~至]\d+[Kk](?:·\d+薪)?/);
        if (match) {
            console.log('[BOSS插件] 薪资（方法1）:', match[0]);
            return match[0];
        }
    }
    return '未知薪资';
}

// 提取地点（优先DOM选择器，精准提取城市+区）
function extractLocation(lines) {
    var cities = ['北京', '上海', '广州', '深圳', '杭州', '苏州', '成都', '武汉', '南京', '西安', '长沙', '天津', '重庆', '郑州', '东莞', '佛山', '合肥', '青岛', '大连', '厦门', '无锡', '宁波', '福州', '济南', '沈阳', '哈尔滨', '长春', '昆明', '贵阳', '珠海', '中山', '惠州', '常州', '徐州', '烟台', '石家庄', '太原', '兰州', '乌鲁木齐', '南昌', '南宁', '海口', '三亚'];
    
    // 方法1: 使用DOM选择器定位地点元素
    var locSelectors = [
        '[class*="location"]',
        '.job-area',
        '.job-location',
        '[class*="area"]'
    ];
    
    for (var s = 0; s < locSelectors.length; s++) {
        var elem = document.querySelector(locSelectors[s]);
        if (elem && elem.innerText) {
            var text = elem.innerText.trim();
            // 从文本中提取"城市+区"格式（如"上海闵行区"）
            for (var c = 0; c < cities.length; c++) {
                var match = text.match(new RegExp(cities[c] + '[市]?[\\u4e00-\\u9fa5]*?[区县]?'));
                if (match) {
                    console.log('[BOSS插件] 地点（方法1-选择器 ' + locSelectors[s] + '）:', match[0]);
                    return match[0];
                }
            }
        }
    }
    
    // 方法2: 从薪资行附近查找地点
    for (var i = 0; i < lines.length && i < 80; i++) {
        var line = lines[i].trim();
        var salaryMatch = line.match(/\d+[-~至]\d+[Kk]/);
        if (salaryMatch) {
            for (var offset = -3; offset <= 5; offset++) {
                var nearIdx = i + offset;
                if (nearIdx < 0 || nearIdx >= lines.length) continue;
                var nearLine = lines[nearIdx].trim();
                if (nearLine.length > 20) continue;
                
                for (var c2 = 0; c2 < cities.length; c2++) {
                    if (nearLine.indexOf(cities[c2]) >= 0) {
                        var nearMatch = nearLine.match(new RegExp(cities[c2] + '[市]?[\\u4e00-\\u9fa5]*?[区县]?'));
                        if (nearMatch) {
                            console.log('[BOSS插件] 地点（方法2-薪资附近）:', nearMatch[0]);
                            return nearMatch[0];
                        }
                    }
                }
            }
            break;
        }
    }
    
    // 方法3: 前30行文本查找
    for (var i3 = 0; i3 < lines.length && i3 < 30; i3++) {
        var line3 = lines[i3].trim();
        if (line3.length > 15) continue;
        
        for (var c3 = 0; c3 < cities.length; c3++) {
            if (line3.indexOf(cities[c4]) >= 0) {
                var match3 = line3.match(new RegExp(cities[c4] + '[市]?[\\u4e00-\\u9fa5]*?[区县]?'));
                if (match3) {
                    console.log('[BOSS插件] 地点（方法3-文本搜索）:', match3[0]);
                    return match3[0];
                }
            }
        }
    }
    
    return '未知地点';
}

// 提取职位描述 - 核心功能（优先DOM选择器，回退文本分析）
function extractJobDescription(lines) {
    // ===== 方法1: DOM选择器直接定位职位描述容器 =====
    var descSelectors = [
        '.job-sec-text',
        '.job-detail-content',
        '.job-desc',
        '.detail-content',
        '.job-detail-section .text'
    ];
    
    for (var si = 0; si < descSelectors.length; si++) {
        var elem = document.querySelector(descSelectors[si]);
        if (elem && elem.innerText && elem.innerText.trim().length > 50) {
            var text = elem.innerText.trim();
            // 清理：移除末尾可能附带的无关内容
            var stopWords = ['立即沟通', '竞争力分析', 'BOSS安全提示', 'BOSS 安全提示'];
            for (var sw = 0; sw < stopWords.length; sw++) {
                var stopIdx = text.indexOf(stopWords[sw]);
                if (stopIdx > 0) {
                    text = text.substring(0, stopIdx).trim();
                }
            }
            console.log('[BOSS插件] 职位描述（方法1-DOM选择器 ' + descSelectors[si] + '），长度:', text.length);
            return text;
        }
    }
    
    // ===== 方法2: 回退到逐行文本分析 =====
    console.log('[BOSS插件] DOM选择器未找到职位描述容器，回退到逐行分析');
    
    var descKeywords = ['岗位职责', '任职要求', '职位描述', '工作职责', '岗位要求'];
    var stopKeywords = [
        '公司介绍', '福利待遇', '相似职位', '立即沟通', '感兴趣',
        '竞争力分析', '个人综合排名', 'BOSS安全提示', 'BOSS 安全提示',
        '先生', '女士', '招聘经理', '3日内活跃'
    ];
    
    var descStart = -1;
    var descEnd = -1;
    
    // 查找描述开始位置（找到第一个关键词）
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line) continue;
        
        if (descStart === -1) {
            for (var dk = 0; dk < descKeywords.length; dk++) {
                if (line.indexOf(descKeywords[dk]) >= 0) {
                    descStart = i;
                    console.log('[BOSS插件] 职位描述开始于第', i, '行');
                    break;
                }
            }
        }
    }
    
    // 查找描述结束位置（从descStart开始，找到第一个停止关键词）
    if (descStart !== -1) {
        for (var j = descStart; j < lines.length; j++) {
            var line2 = lines[j].trim();
            if (!line2) continue;
            
            var shouldStop = false;
            for (var sk = 0; sk < stopKeywords.length; sk++) {
                if (line2.indexOf(stopKeywords[sk]) >= 0) {
                    shouldStop = true;
                    descEnd = j;
                    console.log('[BOSS插件] 职位描述结束于第', j, '行');
                    break;
                }
            }
            
            if (shouldStop) break;
        }
    }
    
    // 提取描述内容
    if (descStart !== -1) {
        if (descEnd === -1) descEnd = lines.length;
        
        var descLines = [];
        for (var k = descStart; k < descEnd; k++) {
            var descLine = lines[k].trim();
            if (descLine) {
                descLines.push(descLine);
            }
        }
        
        var result = descLines.join('\n');
        console.log('[BOSS插件] 职位描述（方法2-逐行分析），共', descLines.length, '行');
        return result;
    }
    
    console.log('[BOSS插件] 未找到职位描述');
    return '未能提取职位描述';
}

// 添加一键复制按钮
function addCopyButton() {
    if (document.getElementById('boss-copy-btn')) return;
    
    var btn = document.createElement('button');
    btn.id = 'boss-copy-btn';
    btn.innerHTML = '📋 复制JD信息';
    btn.style.cssText = 'position:fixed;top:60px;right:10px;background:#007bff;color:white;border:none;padding:12px 18px;border-radius:5px;cursor:pointer;z-index:99999;font-size:14px;box-shadow:0 2px 10px rgba(0,0,0,0.3);font-weight:bold;';
    
    btn.onclick = function() {
        console.log('[BOSS插件] 开始复制...');
        var data = extractJDInfo();
        
        // 格式化为文本
        var text = '【职位名称】' + (data.title || '未知') + '\n\n';
        text += '【公司名称】' + (data.company || '未知') + '\n\n';
        text += '【融资阶段】' + (data.funding || '未知') + '\n\n';
        text += '【公司规模】' + (data.companySize || '未知') + '\n\n';
        text += '【薪资范围】' + (data.salary || '未知') + '\n\n';
        text += '【工作地点】' + (data.location || '未知') + '\n\n';
        text += '【职位描述】\n' + (data.description || '请手动复制') + '\n\n';
        text += '【链接】' + (data.url || '') + '\n';
        
        console.log('[BOSS插件] 复制内容:\n' + text.substring(0, 500) + '...');
        
        // 复制到剪贴板
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function() {
                showCopySuccess(btn);
            }).catch(function() {
                fallbackCopy(text, btn);
            });
        } else {
            fallbackCopy(text, btn);
        }
    };
    
    document.body.appendChild(btn);
    console.log('[BOSS插件] 复制按钮已添加');
}

// 降级复制方案
function fallbackCopy(text, btn) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand('copy');
        showCopySuccess(btn);
    } catch (e) {
        console.error('[BOSS插件] 复制失败:', e);
        btn.innerHTML = '❌ 复制失败';
        setTimeout(function() {
            btn.innerHTML = '📋 复制JD信息';
        }, 2000);
    }
    document.body.removeChild(textarea);
}

// 显示复制成功
function showCopySuccess(btn) {
    btn.innerHTML = '✅ 已复制！';
    btn.style.background = '#28a745';
    setTimeout(function() {
        btn.innerHTML = '📋 复制JD信息';
        btn.style.background = '#007bff';
    }, 2000);
}

// 监听消息
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    console.log('[BOSS插件] 收到消息:', request.action);
    
    if (request.action === 'ping') {
        sendResponse({success: true, message: 'pong'});
    }
    else if (request.action === 'extractJD') {
        try {
            var data = extractJDInfo();
            console.log('[BOSS插件] 提取成功，描述长度:', data.description ? data.description.length : 0);
            sendResponse({success: true, data: data});
        } catch (error) {
            console.error('[BOSS插件] 提取失败:', error);
            sendResponse({success: false, error: error.message});
        }
    } else if (request.action === 'debugCompany') {
        try {
            var debugResults = debugCompanySelectors();
            sendResponse({success: true, debug: debugResults});
        } catch (error) {
            sendResponse({success: false, error: error.message});
        }
    } else if (request.action === 'unlockCopy') {
        try {
            unlockCopy();
            sendResponse({success: true});
        } catch (error) {
            console.error('[BOSS插件] 解锁失败:', error);
            sendResponse({success: false, error: error.message});
        }
    }
    
    return true; // 保持消息通道开放
});

// 页面加载完成后初始化
function init() {
    console.log('[BOSS插件] 开始初始化...');
    setTimeout(function() {
        unlockCopy();
        addCopyButton();
        console.log('[BOSS插件] 初始化完成！');
    }, 1000);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// 调试函数：列出所有公司名选择器的匹配结果
function debugCompanySelectors() {
    var allSelectors = [
        '.company-info-panel .name',
        '.company-info-panel .company-name',
        '.company-card .name',
        '.company-card .company-name',
        '.company-basic-info .name',
        '.company-basic-info .company-name',
        '.company-logo + .name',
        '.company-logo + .company-name',
        '.company-info .name',
        '.company-info .company-name',
        '.company-name a',
        '.company-name',
        '.job-company .name a',
        '.job-company .name',
        '.company-info .name a',
        'a[ka="job-detail-company"]',
        'a[ka="search-job-company"]',
        '.business-name',
        '.company-brand',
        'a[href*="/gongsi/"]',
        '.job-box .company-name',
        '.info-primary .name'
    ];
    
    var results = [];
    for (var i = 0; i < allSelectors.length; i++) {
        var elem = document.querySelector(allSelectors[i]);
        if (elem) {
            results.push({
                selector: allSelectors[i],
                text: elem.innerText.trim().split('\n')[0].trim(),
                tagName: elem.tagName,
                href: elem.href || '',
                className: elem.className || ''
            });
        }
    }
    
    // 额外调试：查找所有 .company-name 元素（可能有多个）
    var allCompanyNames = document.querySelectorAll('.company-name');
    var multiResults = [];
    for (var m = 0; m < allCompanyNames.length; m++) {
        var cn = allCompanyNames[m];
        multiResults.push({
            index: m,
            text: cn.innerText.trim().split('\n')[0].trim(),
            tagName: cn.tagName,
            className: cn.className || '',
            parentClass: cn.parentElement ? cn.parentElement.className : '',
            parentTag: cn.parentElement ? cn.parentElement.tagName : ''
        });
    }
    
    // 额外调试：查找所有 /gongsi/ 链接
    var gongsiLinks = document.querySelectorAll('a[href*="/gongsi/"]');
    var gongsiResults = [];
    for (var g = 0; g < gongsiLinks.length; g++) {
        var gl = gongsiLinks[g];
        gongsiResults.push({
            index: g,
            text: gl.innerText.trim().split('\n')[0].trim(),
            href: gl.href || '',
            className: gl.className || ''
        });
    }
    
    // 额外调试：查找右侧公司信息区域（sider）
    var siderSelectors = ['.sider-company', '.job-sider', '.job-side', '.sider', '[class*="sider"]', '[class*="side-card"]'];
    var siderResults = [];
    for (var s = 0; s < siderSelectors.length; s++) {
        var se = document.querySelector(siderSelectors[s]);
        if (se) {
            siderResults.push({
                selector: siderSelectors[s],
                text: se.innerText.trim().substring(0, 200),
                className: se.className || ''
            });
        }
    }
    
    // 地点选择器
    var locSelectors = ['.job-location', '.job-area', '.location', '[class*="location"]', '[class*="area"]'];
    var locResults = [];
    for (var j = 0; j < locSelectors.length; j++) {
        var locElem = document.querySelector(locSelectors[j]);
        if (locElem) {
            locResults.push({
                selector: locSelectors[j],
                text: locElem.innerText.trim(),
                className: locElem.className || ''
            });
        }
    }
    
    return {
        companySelectors: results,
        allCompanyNames: multiResults,
        gongsiLinks: gongsiResults,
        siderResults: siderResults,
        locationSelectors: locResults
    };
}
