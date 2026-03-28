import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';

let statusBarItem: vscode.StatusBarItem;
let isRtlEnabled = false;

export function activate(context: vscode.ExtensionContext) {
    console.log('Antigravity RTL extension is active.');

    isRtlEnabled = context.globalState.get<boolean>('antigravityRtlEnabled', false);

    const toggleCommandId = 'antigravityRtl.toggle';
    context.subscriptions.push(vscode.commands.registerCommand(toggleCommandId, () => {
        isRtlEnabled = !isRtlEnabled;
        context.globalState.update('antigravityRtlEnabled', isRtlEnabled);
        updateStatusBarItem();
        applyRtlHack(context, isRtlEnabled);
    }));

    const restoreCommandId = 'antigravityRtl.restoreWorkbench';
    context.subscriptions.push(vscode.commands.registerCommand(restoreCommandId, () => {
        restoreWorkbench();
    }));

    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = toggleCommandId;
    context.subscriptions.push(statusBarItem);

    updateStatusBarItem();
    statusBarItem.show();
}

function updateStatusBarItem() {
    statusBarItem.text = isRtlEnabled ? `$(arrow-left) RTL: ON` : `$(arrow-right) RTL: OFF`;
    statusBarItem.tooltip = `Toggle Right-to-Left Text Direction (Currently ${isRtlEnabled ? 'ON' : 'OFF'})`;
    statusBarItem.backgroundColor = isRtlEnabled ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
}

function getWorkbenchPath(): { path: string, backupPath: string } | null {
    const appRoot = vscode.env.appRoot;
    const outDir = path.join(appRoot, 'out');
    const localPrograms = path.join(process.env['LOCALAPPDATA'] || '', 'Programs');

    const possiblePaths = [
        path.join(outDir, 'vs', 'code', 'electron-browser', 'workbench', 'workbench.html'),
        path.join(outDir, 'vs', 'code', 'electron-sandbox', 'workbench', 'workbench.html'),
        path.join(localPrograms, 'Antigravity', 'resources', 'app', 'out', 'vs', 'code', 'electron-browser', 'workbench', 'workbench.html'),
        path.join(localPrograms, 'Antigravity', 'resources', 'app', 'out', 'vs', 'code', 'electron-sandbox', 'workbench', 'workbench.html'),
        path.join(localPrograms, 'cursor', 'resources', 'app', 'out', 'vs', 'code', 'electron-sandbox', 'workbench', 'workbench.html'),
        path.join(localPrograms, 'cursor', 'resources', 'app', 'out', 'vs', 'code', 'electron-browser', 'workbench', 'workbench.html'),
        path.join(localPrograms, 'Microsoft VS Code', 'resources', 'app', 'out', 'vs', 'code', 'electron-sandbox', 'workbench', 'workbench.html'),
        path.join(localPrograms, 'Microsoft VS Code', 'resources', 'app', 'out', 'vs', 'code', 'electron-browser', 'workbench', 'workbench.html'),
    ];

    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            return { path: p, backupPath: p + '.bak' };
        }
    }
    return null;
}

/**
 * After modifying workbench.html, recalculate its SHA256 checksum and
 * update product.json so the editor's integrity check passes.
 */
function updateChecksums(workbenchHtmlPath: string) {
    try {
        // Find product.json relative to workbench.html
        // workbench.html is at: .../resources/app/out/vs/code/.../workbench/workbench.html
        // product.json is at:   .../resources/app/product.json
        const appRoot = vscode.env.appRoot; // .../resources/app
        const productJsonPath = path.join(appRoot, 'product.json');

        if (!fs.existsSync(productJsonPath)) {
            return;
        }

        const productJson = JSON.parse(fs.readFileSync(productJsonPath, 'utf-8'));

        // Calculate relative path from app root for the checksums key
        // e.g. "out/vs/code/electron-browser/workbench/workbench.html"
        const relativePath = path.relative(appRoot, workbenchHtmlPath).replace(/\\/g, '/');

        // Calculate new SHA256 of the modified file
        const fileContent = fs.readFileSync(workbenchHtmlPath);
        const newHash = crypto.createHash('sha256').update(fileContent).digest('base64').replace(/=+$/, '');

        // Initialize checksums object if it doesn't exist
        if (!productJson.checksums) {
            productJson.checksums = {};
        }

        // Update the checksum for workbench.html
        productJson.checksums[relativePath] = newHash;

        // Write product.json back
        fs.writeFileSync(productJsonPath, JSON.stringify(productJson, null, '\t'), 'utf-8');
    } catch (e: any) {
        // If we can't update checksums, it's not fatal — just show the corruption warning
        console.log('Antigravity RTL: Could not update checksums:', e.message);
    }
}

function applyRtlHack(context: vscode.ExtensionContext, enable: boolean) {
    try {
        const workbenchPaths = getWorkbenchPath();

        if (!workbenchPaths) {
            vscode.window.showErrorMessage('Antigravity RTL: Could not locate workbench.html.');
            return;
        }

        const targetHtmlPath = workbenchPaths.path;
        const backupPath = workbenchPaths.backupPath;

        // Auto backup if not exists
        if (!fs.existsSync(backupPath)) {
            fs.copyFileSync(targetHtmlPath, backupPath);
        }

        let htmlContent = fs.readFileSync(targetHtmlPath, 'utf-8');

        const markerStart = '<!-- ANTIGRAVITY-RTL-START -->';
        const markerEnd = '<!-- ANTIGRAVITY-RTL-END -->';

        // Remove existing injection
        const regex = new RegExp(`${markerStart}[\\s\\S]*?${markerEnd}`, 'g');
        htmlContent = htmlContent.replace(regex, '');

        if (enable) {
            const cssPath = path.join(context.extensionPath, 'src', 'rtl-styles.css');
            if (fs.existsSync(cssPath)) {
                const cssContent = fs.readFileSync(cssPath, 'utf-8');
                const injection = `\n${markerStart}\n<style id="antigravity-rtl-style">\n${cssContent}\n</style>\n${markerEnd}\n`;
                htmlContent = htmlContent.replace('</html>', `${injection}</html>`);
            }
        }

        fs.writeFileSync(targetHtmlPath, htmlContent, 'utf-8');

        // Update checksums to prevent corruption warning
        updateChecksums(targetHtmlPath);

        // Auto-reload
        vscode.window.setStatusBarMessage(`$(sync~spin) RTL ${enable ? 'מופעל' : 'כבוי'} — טוען מחדש...`, 2000);
        setTimeout(() => {
            vscode.commands.executeCommand('workbench.action.reloadWindow');
        }, 800);

    } catch (e: any) {
        if (e.code === 'EPERM' || e.code === 'EACCES') {
            vscode.window.showErrorMessage('Antigravity RTL: Permission denied. Please run as Administrator.');
        } else {
            vscode.window.showErrorMessage(`Antigravity RTL: ${e.message}`);
        }
    }
}

function restoreWorkbench() {
    try {
        const workbenchPaths = getWorkbenchPath();
        if (!workbenchPaths) {
            vscode.window.showErrorMessage('Antigravity RTL: Could not locate workbench.html.');
            return;
        }

        const { path: targetHtmlPath, backupPath } = workbenchPaths;

        if (!fs.existsSync(backupPath)) {
            vscode.window.showWarningMessage('Antigravity RTL: No backup found.');
            return;
        }

        fs.copyFileSync(backupPath, targetHtmlPath);

        // Update checksums after restore too
        updateChecksums(targetHtmlPath);

        vscode.window.setStatusBarMessage('$(check) RTL: Workbench restored!', 2000);
        setTimeout(() => {
            vscode.commands.executeCommand('workbench.action.reloadWindow');
        }, 800);

    } catch (e: any) {
        if (e.code === 'EPERM' || e.code === 'EACCES') {
            vscode.window.showErrorMessage('Antigravity RTL: Permission denied. Please run as Administrator.');
        } else {
            vscode.window.showErrorMessage(`Antigravity RTL: ${e.message}`);
        }
    }
}

export function deactivate() { }
