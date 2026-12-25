const desktop = require('@opencode/plugin');

function projectDir(project) {
    return (project && (project.canonical || project.worktree)) || '';
}

function normPath(value) {
    return String(value || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

function folderName(dir) {
    const parts = String(dir || '').replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : String(dir || '');
}

function isUserHomeRoot(dir) {
    return /^[a-z]:\/users\/[^/]+$/i.test(normPath(dir));
}

function displayLabel(project, dir) {
    const rawName = String((project && project.name) || '').trim();
    if (!rawName || normPath(rawName) === normPath(dir)) {
        return folderName(dir);
    }
    return rawName;
}

module.exports = desktop.defineWindow(ctx => {
    const sessions = ctx.GetService('Sessions');
    const dialogs = ctx.GetService('Dialog');
    const api = ctx.GetService('Server');
    const toast = ctx.GetService('Toast');

    function findSession(sessionId) {
        const all = sessions.List({ server: '*' }) || [];
        const list = all.length ? all : (sessions.List() || []);
        return list.find(item => item && item.id === sessionId) || { id: sessionId };
    }

    async function pickAndMove(sessionId) {
        const session = findSession(sessionId);
        const server = session.serverId || session.server || 'local';

        const answer = await api.RequestAsync('GET', '/api/project', undefined, { server, timeout: 30 });
        const raw = answer && answer.ok
            ? (Array.isArray(answer.json) ? answer.json : (answer.json && answer.json.data) || [])
            : [];

        const current = normPath(session.directory);
        const seen = new Set();
        const targets = [];

        for (const project of raw) {
            if (!project || project.id === 'global') continue;
            const dir = projectDir(project);
            const key = normPath(dir);
            if (!dir || key === current || seen.has(key)) continue;
            if (isUserHomeRoot(dir) && !String(project.name || '').trim()) continue;

            seen.add(key);
            targets.push({
                project,
                dir,
                label: displayLabel(project, dir),
            });
        }

        targets.sort((a, b) => a.label.localeCompare(b.label, 'ru'));

        if (!targets.length) {
            toast.Error('Переместить в проект', 'Нет других проектов с заданным каталогом');
            return;
        }

        const picked = await dialogs.SelectAsync({
            title: 'Переместить в проект' + (session.title ? ' · ' + session.title : ''),
            placeholder: 'Поиск проекта…',
            options: targets.map((entry, index) => ({
                value: String(index),
                label: entry.label,
                description: entry.dir,
            })),
        });
        if (picked == null) return;

        const chosen = targets[Number(picked)];
        if (!chosen) return;

        const scope = { server, timeout: 30 };
        if (session.directory) scope.directory = session.directory;

        const reply = await api.RequestAsync(
            'POST',
            '/api/session/' + api.EncodeUri(session.id) + '/move',
            { directory: chosen.dir, delivery: 'queue' },
            scope,
        );
        if (!reply || !reply.ok) {
            throw new Error((reply && (reply.error || 'HTTP ' + reply.status)) || 'Ошибка переноса');
        }

        toast.Success('Перемещено', chosen.label);
    }

    ctx.AddMenuItem({
        id: 'move-session-target-project',
        menu: 'session.row',
        title: 'Переместить в проект',
        icon: 'folder',
        order: 40,
        when: sessionId => Boolean(sessionId),
        run: sessionId => {
            pickAndMove(sessionId).catch(error => {
                toast.Error('Переместить в проект', String(error));
            });
        },
    });
});
