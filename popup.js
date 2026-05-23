// popup.js - 弹出窗口的逻辑（优化版，支持完整提取）

let collectedJDs = [];

document.addEventListener('DOMContentLoaded', () => {
    const scanBtn = document.getElementById('scanBtn');
    const generateBtn = document.getElementById('generateBtn');
    const jdCount = document.getElementById('jdCount');
    const progressSection = document.getElementById('progressSection');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const jdList = document.getElementById('jdList');
    const statusMessage = document.getElementById('statusMessage');

    // 扫描当前所有标签页
    scanBtn.addEventListener('click', async () => {
        scanBtn.disabled = true;
        scanBtn.textContent = '🔄 扫描中...';
        jdList.classList.add('hidden');
        statusMessage.classList.add('hidden');

        try {
            // 获取所有标签页
            const tabs = await chrome.tabs.query({});
            
            // 过滤出 Boss 直聘的 JD 页面
            const jdTabs = tabs.filter(tab => 
                tab.url && 
                tab.url.includes('zhipin.com') && 
                tab.url.includes('job_detail')
            );

            jdCount.textContent = jdTabs.length;

            if (jdTabs.length === 0) {
                showStatus('未检测到Boss直聘JD页面，请确保已打开职位描述页面', 'error');
                scanBtn.disabled = false;
                scanBtn.textContent = '🔍 扫描当前所有标签页';
                return;
            }

            // 显示进度条
            progressSection.classList.remove('hidden');
            jdList.classList.remove('hidden');
            jdList.innerHTML = '';
            
            collectedJDs = [];
            let processed = 0;

            // 遍历所有 JD 标签页，提取信息
            for (const tab of jdTabs) {
                progressText.textContent = `正在处理 (${processed + 1}/${jdTabs.length}): ${tab.title}`;
                progressFill.style.width = `${(processed / jdTabs.length) * 100}%`;

                try {
                    // 确保content script已加载
                    await ensureContentScriptLoaded(tab.id);
                    
                    // 向 content script 发送消息获取 JD 信息
                    const response = await chrome.tabs.sendMessage(tab.id, { action: 'extractJD' });
                    
                    if (response && response.success) {
                        console.log('[Popup] 收到JD数据，描述长度:', response.data.description ? response.data.description.length : 0);
                        collectedJDs.push(response.data);
                        
                        // 添加到列表显示
                        const jdItem = document.createElement('div');
                        jdItem.className = 'jd-item';
                        jdItem.innerHTML = `
                            <div class="jd-title">${response.data.title || '未知职位'}</div>
                            <div class="jd-company">${response.data.company || '未知公司'} | ${response.data.funding || ''} | ${response.data.companySize || ''} | ${response.data.salary || '未知薪资'}</div>
                            <div class="jd-status">✅ 已提取</div>
                        `;
                        jdList.appendChild(jdItem);
                    } else {
                        throw new Error('提取失败：' + (response ? response.error : '未知错误'));
                    }
                } catch (error) {
                    console.error(`提取标签页 ${tab.id} 失败:`, error);
                    
                    // 显示详细错误状态
                    const jdItem = document.createElement('div');
                    jdItem.className = 'jd-item';
                    jdItem.innerHTML = `
                        <div class="jd-title">${tab.title}</div>
                        <div class="jd-company" style="color:#999;">❌ 错误: ${error.message || error}</div>
                    `;
                    jdList.appendChild(jdItem);
                }

                processed++;
                progressFill.style.width = `${(processed / jdTabs.length) * 100}%`;
            }

            progressText.textContent = `完成！成功处理 ${collectedJDs.length} 个JD`;
            progressFill.style.width = '100%';

            if (collectedJDs.length > 0) {
                generateBtn.disabled = false;
                showStatus(`成功收集 ${collectedJDs.length} 个职位信息`, 'success');
            } else {
                showStatus('未能成功提取任何JD信息，请尝试手动复制', 'error');
            }

        } catch (error) {
            console.error('扫描失败:', error);
            showStatus('扫描失败: ' + error.message, 'error');
        } finally {
            scanBtn.disabled = false;
            scanBtn.textContent = '🔍 扫描当前所有标签页';
        }
    });

    // 确保content script已加载
    async function ensureContentScriptLoaded(tabId) {
        // 第一步：先尝试直接发消息，看content script是否已就绪
        try {
            const pingResp = await chrome.tabs.sendMessage(tabId, { action: 'ping' });
            if (pingResp && pingResp.success) {
                console.log('标签页', tabId, 'content script已就绪（已有）');
                return;
            }
        } catch (error) {
            // ping失败，需要注入
            console.log('标签页', tabId, 'content script未就绪，尝试注入');
        }
        
        // 第二步：尝试用 scripting API 注入
        try {
            await chrome.scripting.executeScript({
                target: { tabId: tabId },
                files: ['content.js']
            });
            // 等待脚本初始化
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            // 验证
            const pingResp2 = await chrome.tabs.sendMessage(tabId, { action: 'ping' });
            if (pingResp2 && pingResp2.success) {
                console.log('标签页', tabId, 'content script已就绪（注入成功）');
                return;
            }
        } catch (error) {
            console.log('标签页', tabId, 'scripting注入失败:', error.message);
        }
        
        // 第三步：注入也失败，提示用户刷新
        throw new Error('请先刷新此页面后再扫描');
    }

    // 解锁复制功能
    const unlockBtn = document.getElementById('unlockBtn');
    
    // 调试按钮：查看选择器匹配结果
    const debugBtn = document.getElementById('debugBtn');
    debugBtn.addEventListener('click', async () => {
        try {
            const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!activeTab || !activeTab.url || !activeTab.url.includes('zhipin.com')) {
                showStatus('请先打开一个Boss直聘页面', 'error');
                return;
            }
            await ensureContentScriptLoaded(activeTab.id);
            const response = await chrome.tabs.sendMessage(activeTab.id, { action: 'debugCompany' });
            if (response && response.success) {
                var debugText = '=== 公司名选择器匹配 ===\n';
                response.debug.companySelectors.forEach(function(item) {
                    debugText += item.selector + ' → [' + item.tagName + '] "' + item.text + '"\n';
                });
                debugText += '\n=== 所有.company-name元素 ===\n';
                response.debug.allCompanyNames.forEach(function(item) {
                    debugText += '#' + item.index + ' "' + item.text + '" parent=' + item.parentTag + '.' + item.parentClass.substring(0,50) + '\n';
                });
                debugText += '\n=== /gongsi/链接 ===\n';
                response.debug.gongsiLinks.forEach(function(item) {
                    debugText += '#' + item.index + ' "' + item.text + '" href=' + item.href.substring(0,80) + '\n';
                });
                debugText += '\n=== 右侧sider区域 ===\n';
                response.debug.siderResults.forEach(function(item) {
                    debugText += item.selector + ' → "' + item.text.substring(0,100) + '"\n';
                });
                debugText += '\n=== 地点选择器匹配 ===\n';
                response.debug.locationSelectors.forEach(function(item) {
                    debugText += item.selector + ' → "' + item.text + '"\n';
                });
                // 复制到剪贴板
                await navigator.clipboard.writeText(debugText);
                showStatus('✅ 调试信息已复制到剪贴板，请粘贴到这里发给我', 'success');
            } else {
                showStatus('调试失败，请刷新页面后重试', 'error');
            }
        } catch (error) {
            showStatus('调试失败: ' + error.message, 'error');
        }
    });
    
    unlockBtn.addEventListener('click', async () => {
        try {
            // 获取当前活动标签页
            const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!activeTab || !activeTab.url || !activeTab.url.includes('zhipin.com')) {
                showStatus('请先打开一个Boss直聘页面', 'error');
                return;
            }

            unlockBtn.disabled = true;
            unlockBtn.textContent = '⏳ 解锁中...';

            // 确保content script已加载
            await ensureContentScriptLoaded(activeTab.id);
            
            // 向 content script 发送解锁复制的消息
            const response = await chrome.tabs.sendMessage(activeTab.id, { action: 'unlockCopy' });
            
            if (response && response.success) {
                showStatus('✅ 复制功能已解锁！现在可以选择和复制文本了', 'success');
            } else {
                showStatus('解锁失败，请刷新页面后重试', 'error');
            }
        } catch (error) {
            console.error('解锁失败:', error);
            showStatus('解锁失败: ' + error.message, 'error');
        } finally {
            unlockBtn.disabled = false;
            unlockBtn.textContent = '🔓 解锁复制功能';
        }
    });

    // 生成 Markdown 文件（完整版，包含所有提取的信息）
    generateBtn.addEventListener('click', () => {
        if (collectedJDs.length === 0) {
            showStatus('没有可生成的JD数据', 'error');
            return;
        }

        generateBtn.disabled = true;
        generateBtn.textContent = '📥 生成中...';

        try {
            const markdown = generateMarkdown(collectedJDs);
            downloadMarkdown(markdown);
            showStatus(`✅ 成功生成Markdown文件！共 ${collectedJDs.length} 个职位，所有信息已自动提取`, 'success');
        } catch (error) {
            console.error('生成失败:', error);
            showStatus('生成失败: ' + error.message, 'error');
        } finally {
            generateBtn.disabled = false;
            generateBtn.textContent = '📥 生成Markdown文件';
        }
    });

    // 生成 Markdown 内容 - 完整版（直接使用提取的数据）
    function generateMarkdown(jds) {
        let md = '# Boss直聘职位描述汇总\n\n';
        md += `> 生成时间: ${new Date().toLocaleString('zh-CN')}\n\n`;
        md += `> 共收集 ${jds.length} 个职位\n\n`;
        md += '---\n\n';

        jds.forEach((jd, index) => {
            md += `## ${index + 1}. ${jd.title || '未知职位'}\n\n`;
            md += `**公司**: ${jd.company || '未知公司'}\n\n`;
            md += `**融资阶段**: ${jd.funding || '未知'}\n\n`;
            md += `**公司规模**: ${jd.companySize || '未知'}\n\n`;
            md += `**薪资**: ${jd.salary || '未知薪资'}\n\n`;
            md += `**地点**: ${jd.location || '未知地点'}\n\n`;
            
            // 直接显示提取到的职位描述
            md += `**职位描述**: \n\n`;
            if (jd.description && jd.description.length > 50) {
                md += jd.description + '\n\n';
            } else {
                md += `*（未能自动提取职位描述，请手动补充）*\n\n`;
            }
            
            md += `**链接**: ${jd.url || '未知'}\n\n`;
            md += '---\n\n';
        });

        return md;
    }

    // 下载 Markdown 文件
    function downloadMarkdown(content) {
        const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Boss直聘JD汇总_${new Date().toISOString().slice(0,10)}.md`;
        a.click();
        URL.revokeObjectURL(url);
    }

    // 显示状态消息
    function showStatus(message, type) {
        statusMessage.textContent = message;
        statusMessage.className = `status status-${type}`;
        statusMessage.classList.remove('hidden');
    }
});
