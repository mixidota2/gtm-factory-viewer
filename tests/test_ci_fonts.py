"""Exercise the font installer without network, sudo, or package installation."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).with_name('install_ci_fonts.sh').resolve()


class FontInstallerTest(unittest.TestCase):
    def run_installer(self, fail='', primary_timeout=False, download_timeout=False, snapshot_download_fail=0):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            bin_dir = root / 'bin'
            bin_dir.mkdir()
            commands = {
                'sudo': '#!/bin/bash\nexec "$@"\n',
                'timeout': '#!/bin/bash\nshift 3\nexec "$@"\n',
                'apt-get': '''#!/usr/bin/env python3
import os,sys,pathlib
args=sys.argv[1:]
phase='update' if 'update' in args else ('download' if '--download-only' in args else 'install')
with open(os.environ['FONT_TEST_LOG'],'a') as f: f.write(phase+' '+repr(args)+'\\n')
if phase=='update' and os.environ.get('FONT_TEST_PRIMARY_TIMEOUT')=='1':
    lists=next(x.split('=',1)[1] for x in args if x.startswith('Dir::State::lists='))
    if lists.endswith('/lists-primary'):
        sys.exit(124)
if os.environ.get('FONT_TEST_FAIL')==phase: sys.exit(42)
if phase=='download':
    assert args[-2]=='install', 'apt-get requires an install command before the package'
    archive=next(x.split('=',1)[1] for x in args if x.startswith('Dir::Cache::archives='))
    partial=pathlib.Path(archive,'partial','fonts-noto-cjk_test.deb')
    if archive.endswith('/archives-primary') and os.environ.get('FONT_TEST_DOWNLOAD_TIMEOUT')=='1':
        partial.write_bytes(b'incomplete-primary-data')
        sys.exit(124)
    if archive.endswith('/archives-snapshot'):
        assert not partial.exists(), 'the second archive gets a fresh cache'
        fail_code=int(os.environ.get('FONT_TEST_SNAPSHOT_DOWNLOAD_FAIL','0'))
        if fail_code:
            sys.exit(fail_code)
    pathlib.Path(archive,'fonts-noto-cjk_test.deb').write_bytes(b'test-only')
''',
                'fc-cache': '#!/bin/bash\necho cache >> "$FONT_TEST_LOG"\n',
                'dpkg-query': '#!/bin/bash\necho "fonts-noto-cjk 1:20230817+repack1-3"\n',
            }
            for name, body in commands.items():
                target = bin_dir / name
                target.write_text(body)
                target.chmod(0o755)
            env = dict(os.environ, PATH=str(bin_dir)+':'+os.environ['PATH'],
                       FONT_TEST_LOG=str(root/'calls'), FONT_TEST_FAIL=fail,
                       FONT_TEST_PRIMARY_TIMEOUT='1' if primary_timeout else '0',
                       FONT_TEST_DOWNLOAD_TIMEOUT='1' if download_timeout else '0',
                       FONT_TEST_SNAPSHOT_DOWNLOAD_FAIL=str(snapshot_download_fail))
            result = subprocess.run(['bash',str(SCRIPT)],cwd=root,env=env,capture_output=True,text=True)
            log = (root/'calls').read_text()
            evidence = root/'browser-evidence'
            sources = (evidence/'font-source.sources').read_text()
            self.assertIn('https://archive.ubuntu.com/ubuntu', (evidence/'font-source-primary.sources').read_text())
            switches_to_snapshot = primary_timeout or download_timeout
            self.assertEqual((evidence/'font-source-snapshot.sources').exists(), switches_to_snapshot)
            endpoint = 'https://snapshot.ubuntu.com/ubuntu/20261205T000000Z' if switches_to_snapshot else 'https://archive.ubuntu.com/ubuntu'
            self.assertIn(endpoint, sources)
            self.assertIn('Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg', sources)
            if primary_timeout:
                self.assertEqual('primary update exit: 124\n', (evidence/'font-update-status.txt').read_text())
            self.assertNotIn('Check-Valid-Until', log)
            self.assertIn('Dir::Etc::sourceparts=-',log)
            self.assertNotIn('allow-unauthenticated',log)
            if download_timeout and not primary_timeout:
                self.assertEqual('primary download exit: 124\n', (evidence/'font-download-status.txt').read_text())
            self.assertEqual(result.returncode,42 if fail else snapshot_download_fail,result.stderr)
            return log, (evidence/'font-package.txt').exists()

    def test_success(self):
        log, complete = self.run_installer()
        self.assertTrue(complete)
        self.assertIn('--no-download',log)
        self.assertIn('--reinstall',log)
        self.assertIn('fonts-noto-cjk=1:20230817+repack1-3',log)
        self.assertIn('cache',log)

    def test_timeout_uses_the_same_pinned_signed_package_and_isolated_indexes(self):
        log, complete = self.run_installer(primary_timeout=True)
        self.assertTrue(complete)
        updates = [line for line in log.splitlines() if line.startswith('update ')]
        self.assertEqual(len(updates), 2)
        self.assertIn('lists-primary', updates[0])
        self.assertIn('lists-snapshot', updates[1])
        self.assertIn("fonts-noto-cjk=1:20230817+repack1-3", log)
        self.assertTrue(all('lists-snapshot' in l for l in log.splitlines() if l.startswith(('download ', 'install '))))

    def test_primary_download_timeout_retries_signed_snapshot_with_clean_archive(self):
        log, complete = self.run_installer(download_timeout=True)
        self.assertTrue(complete)
        phases = [l.split()[0] for l in log.splitlines()]
        self.assertEqual(phases, ['update', 'download', 'update', 'download', 'install', 'cache'])
        self.assertIn('archives-primary', log.splitlines()[1])
        for step in log.splitlines()[2:5]:
            self.assertIn('lists-snapshot', step)
            self.assertIn('archives-snapshot', step)
        for step in log.splitlines()[1:5:2]:
            self.assertIn('fonts-noto-cjk=1:20230817+repack1-3', step)
        self.assertIn('--no-download', log.splitlines()[4])

    def test_snapshot_download_failure_is_fatal_without_install_or_third_attempt(self):
        for error_code in [42,124]:
            with self.subTest(error_code=error_code):
                log, complete = self.run_installer(download_timeout=True,
                                                   snapshot_download_fail=error_code)
                self.assertFalse(complete)
                self.assertEqual([l.split()[0] for l in log.splitlines()],
                                 ['update', 'download', 'update', 'download'])

    def test_already_using_snapshot_never_retries_a_snapshot_timeout(self):
        log, complete = self.run_installer(primary_timeout=True, snapshot_download_fail=124)
        self.assertFalse(complete)
        self.assertEqual([l.split()[0] for l in log.splitlines()],
                         ['update', 'update', 'download'])

    def test_fallback_validation_failure_also_stops(self):
        log, complete = self.run_installer('update', primary_timeout=True)
        self.assertFalse(complete)
        self.assertEqual(sum(line.startswith('update ') for line in log.splitlines()), 2)
        self.assertNotIn('download ',log)

    def test_each_failed_stage_stops_before_font_success(self):
        for stage in ['update','download','install']:
            with self.subTest(stage=stage):
                log, complete = self.run_installer(stage)
                self.assertFalse(complete)
                self.assertNotIn('cache',log)
                if stage=='update': self.assertNotIn('download ',log)
                if stage=='download':
                    self.assertNotIn('install ',log)
                    self.assertNotIn('snapshot',log)


if __name__ == '__main__':
    unittest.main()
