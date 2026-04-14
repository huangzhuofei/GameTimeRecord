const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const os = require('os');

const app = express();
const PORT = 7727;

// 数据文件路径
const DATA_FILE = './data.json';

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // 服务静态文件

// 初始化数据
const initialData = {
    gameTime: {
        xiaoxi: 205,
        boyan: 40
    },
    history: [],
    roles: []
};

// 确保数据文件存在
async function ensureDataFile() {
    try {
        await fs.access(DATA_FILE);
    } catch {
        await fs.writeFile(DATA_FILE, JSON.stringify(initialData, null, 2));
        console.log('数据文件创建成功');
    }
}

// 读取数据
async function readData() {
    try {
        const data = await fs.readFile(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('读取数据失败:', error);
        return initialData;
    }
}

// 写入数据
async function writeData(data) {
    try {
        await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error('写入数据失败:', error);
        return false;
    }
}

// API路由

// 获取游戏时间
app.get('/api/game-time', async (req, res) => {
    try {
        const data = await readData();
        res.json(data.gameTime);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 更新游戏时间
app.post('/api/game-time', async (req, res) => {
    try {
        const { player, time } = req.body;
        const data = await readData();
        data.gameTime[player] = time;
        
        if (await writeData(data)) {
            res.json({ success: true });
        } else {
            res.status(500).json({ error: '保存失败' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 获取历史记录
app.get('/api/history', async (req, res) => {
    try {
        const data = await readData();
        res.json(data.history.slice(0, 50)); // 只返回最近50条
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 添加历史记录
app.post('/api/history', async (req, res) => {
    try {
        const { player, player_name, role, action, amount, reason, old_time, new_time } = req.body;
        const data = await readData();
        
        const record = {
            id: Date.now(),
            player,
            player_name,
            role,
            action,
            amount,
            reason,
            old_time,
            new_time,
            created_at: new Date().toISOString()
        };
        
        data.history.unshift(record);
        
        // 限制历史记录数量
        if (data.history.length > 50) {
            data.history = data.history.slice(0, 50);
        }
        
        if (await writeData(data)) {
            res.json({ success: true, id: record.id });
        } else {
            res.status(500).json({ error: '保存失败' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 获取活跃角色
app.get('/api/roles', async (req, res) => {
    try {
        const data = await readData();
        res.json(data.roles);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 更新角色活跃时间
app.post('/api/roles', async (req, res) => {
    try {
        const { role_name } = req.body;
        const data = await readData();
        
        // 查找现有角色
        const existingRoleIndex = data.roles.findIndex(r => r.role_name === role_name);
        
        if (existingRoleIndex >= 0) {
            // 更新现有角色
            data.roles[existingRoleIndex].last_active = new Date().toISOString();
        } else {
            // 添加新角色
            data.roles.push({
                id: Date.now(),
                role_name,
                last_active: new Date().toISOString()
            });
        }
        
        if (await writeData(data)) {
            res.json({ success: true });
        } else {
            res.status(500).json({ error: '保存失败' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 实时数据同步（Server-Sent Events）
app.get('/api/sync', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    // 发送初始数据
    try {
        const data = await readData();
        res.write(`data: ${JSON.stringify({ type: 'gameTime', data: data.gameTime })}\n\n`);
    } catch (error) {
        console.error('发送初始数据失败:', error);
    }
    
    // 定期发送心跳
    const heartbeat = setInterval(() => {
        res.write('data: {"type": "heartbeat"}\n\n');
    }, 30000);
    
    req.on('close', () => {
        clearInterval(heartbeat);
    });
});

// 启动服务器
async function startServer() {
    await ensureDataFile();
    
    app.listen(PORT, '0.0.0.0', () => {
        const addrs = Object.values(os.networkInterfaces())
            .flat()
            .filter((a) => a && !a.internal && (a.family === 'IPv4' || a.family === 4))
            .map((a) => a.address);
        console.log(`服务器运行在 http://localhost:${PORT}`);
        if (addrs.length) {
            console.log('局域网可尝试:', addrs.map((ip) => `http://${ip}:${PORT}`).join('  '));
        }
        console.log('按 Ctrl+C 停止服务器');
    });
}

startServer().catch(console.error);

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n服务器正在关闭...');
    process.exit(0);
}); 