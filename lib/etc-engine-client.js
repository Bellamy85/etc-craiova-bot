'use strict';

const DEFAULT_POLL_MS = 5000;
const DEFAULT_HEARTBEAT_MS = 60000;

function createEngineClient({ agent, key, baseUrl, logger = console }) {
    const endpoint = String(baseUrl || '').trim().replace(/\/+$/u, '');
    let secureEndpoint = false;
    try {
        const parsed = new URL(endpoint);
        secureEndpoint = parsed.protocol === 'https:' || (parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname));
    } catch { secureEndpoint = false; }
    let pollTimer = null;
    let heartbeatTimer = null;
    let polling = false;
    let stopped = true;

    function headers() {
        return {
            'content-type': 'application/json',
            'x-etc-agent': agent,
            'x-etc-agent-key': key
        };
    }

    async function request(route, options = {}) {
        const response = await fetch(endpoint + route, {
            ...options,
            headers: { ...headers(), ...(options.headers || {}) },
            signal: AbortSignal.timeout(15000)
        });
        if (response.status === 204) return null;
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || 'ETC Engine HTTP ' + response.status);
        return body;
    }

    async function heartbeat(metadata = {}) {
        return request('/heartbeat', {
            method: 'POST',
            body: JSON.stringify({ metadata: { runtime: 'node', ...metadata } })
        });
    }

    async function submitTask(targetAgent, taskType, payload = {}, risk = 'low') {
        return request('/tasks', {
            method: 'POST',
            body: JSON.stringify({
                target_agent: targetAgent,
                task_type: taskType,
                payload,
                risk
            })
        });
    }

    async function getTask(id) {
        return request('/tasks/' + encodeURIComponent(id), { method: 'GET' });
    }

    async function getMemory({ limit = 500, offset = 0 } = {}) {
        const safeLimit = Math.min(1000, Math.max(1, Number(limit) || 500));
        const safeOffset = Math.max(0, Number(offset) || 0);
        return request('/memory?limit=' + safeLimit + '&offset=' + safeOffset, { method: 'GET' });
    }

    async function saveMemory(entry) {
        return request('/memory', {
            method: 'POST',
            body: JSON.stringify(entry)
        });
    }

    async function decide(id, decision) {
        const founderKey = process.env.ETC_ENGINE_FOUNDER_KEY;
        if (!founderKey) throw new Error('ETC_ENGINE_FOUNDER_KEY nu este configurată în procesul principal.');
        const response = await fetch(endpoint + '/tasks/' + encodeURIComponent(id) + '/decision', {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-etc-agent': 'founder',
                'x-etc-agent-key': founderKey
            },
            body: JSON.stringify({ decision }),
            signal: AbortSignal.timeout(15000)
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || 'ETC Engine HTTP ' + response.status);
        return body;
    }

    async function pollOnce(onTask) {
        if (stopped || polling || typeof onTask !== 'function') return;
        polling = true;
        try {
            const envelope = await request('/tasks/next', { method: 'GET' });
            if (!envelope?.task) return;
            const task = envelope.task;
            try {
                const result = await onTask(task);
                await request('/tasks/' + encodeURIComponent(task.id) + '/result', {
                    method: 'POST',
                    body: JSON.stringify({
                        status: 'succeeded',
                        result: result && typeof result === 'object' ? result : { value: result ?? null }
                    })
                });
                logger.info('[ETC ENGINE] Sarcină finalizată:', task.correlation_id, task.task_type);
            } catch (error) {
                await request('/tasks/' + encodeURIComponent(task.id) + '/result', {
                    method: 'POST',
                    body: JSON.stringify({
                        status: 'failed',
                        error: String(error?.message || error).slice(0, 1800),
                        result: { handled: false }
                    })
                }).catch(reportError => logger.error('[ETC ENGINE] Confirmarea eșecului a fost imposibilă:', reportError.message));
                logger.error('[ETC ENGINE] Sarcină eșuată:', task.correlation_id, error?.message || error);
            }
        } catch (error) {
            logger.error('[ETC ENGINE] Conexiune indisponibilă:', error.message);
        } finally {
            polling = false;
        }
    }

    function start(onTask) {
        if (pollTimer || heartbeatTimer) return true;
        if (!endpoint || !secureEndpoint || !key || typeof onTask !== 'function') {
            const keyName = 'ETC_ENGINE_' + String(agent || 'UNKNOWN').toUpperCase() + '_KEY';
            const missing = [];
            if (!endpoint) missing.push('ETC_ENGINE_URL');
            else if (!secureEndpoint) missing.push('ETC_ENGINE_URL (trebuie HTTPS)');
            if (!key) missing.push(keyName);
            if (typeof onTask !== 'function') missing.push('procesator sarcini');
            logger.warn('[ETC ENGINE] Agent dezactivat. Elemente de verificat: ' + missing.join(', '));
            return false;
        }
        stopped = false;
        heartbeat().catch(error => logger.error('[ETC ENGINE] Heartbeat eșuat:', error.message));
        pollOnce(onTask);
        heartbeatTimer = setInterval(() => {
            heartbeat().catch(error => logger.error('[ETC ENGINE] Heartbeat eșuat:', error.message));
        }, DEFAULT_HEARTBEAT_MS);
        pollTimer = setInterval(() => pollOnce(onTask), DEFAULT_POLL_MS);
        heartbeatTimer.unref?.();
        pollTimer.unref?.();
        logger.info('[ETC ENGINE] Monitorizarea agentului a pornit; conectarea va fi confirmată prin heartbeat:', agent);
        return true;
    }

    function stop() {
        stopped = true;
        if (pollTimer) clearInterval(pollTimer);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        pollTimer = null;
        heartbeatTimer = null;
    }

    return { start, stop, heartbeat, submitTask, getTask, getMemory, saveMemory, decide };
}

module.exports = { createEngineClient };
