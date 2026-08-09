// Source file: provides build-windows code used by this application.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const projectDirectory = path.resolve(__dirname, '..');
const releaseDirectory = path.join(projectDirectory, 'release');
const temporaryOutput = fs.mkdtempSync(path.join(os.tmpdir(), 'maison-lucas-builder-'));
const builderCommand = path.join(
    projectDirectory,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder'
);

const publishedArtifact = /^(Maison Lucas POS Setup .+\.exe(?:\.blockmap)?|latest\.yml)$/;

try {
    console.log(`Packaging Windows installer in ${temporaryOutput}`);
    const result = spawnSync(
        builderCommand,
        ['--win', 'nsis', `--config.directories.output=${temporaryOutput}`],
        { cwd: projectDirectory, stdio: 'inherit', shell: process.platform === 'win32' }
    );

    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);

    fs.mkdirSync(releaseDirectory, { recursive: true });
    const artifacts = fs.readdirSync(temporaryOutput).filter((name) => publishedArtifact.test(name));
    if (!artifacts.some((name) => name.endsWith('.exe'))) {
        throw new Error('electron-builder completed without producing a Windows installer');
    }

    for (const artifact of artifacts) {
        fs.copyFileSync(
            path.join(temporaryOutput, artifact),
            path.join(releaseDirectory, artifact)
        );
        console.log(`Published release/${artifact}`);
    }
} finally {
    fs.rmSync(temporaryOutput, { recursive: true, force: true });
}
