from __future__ import annotations

import argparse
import contextlib
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen


DEFAULT_BACKEND_HOST = "0.0.0.0"
DEFAULT_BACKEND_PORT = 8000
DEFAULT_FRONTEND_HOST = "0.0.0.0"
DEFAULT_FRONTEND_PORT = 3000
DEFAULT_HEALTH_TIMEOUT = 60.0
HEALTH_POLL_INTERVAL = 0.5


class DidataCliError(RuntimeError):
    """Raised when the CLI cannot continue safely."""


@dataclass
class RuntimePaths:
    repo_root: Path
    backend_dir: Path
    frontend_dir: Path
    backend_python: Path
    npm_command: str


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if not getattr(args, "command", None):
        parser.print_help()
        return 0

    try:
        if args.command == "start":
            return run_start(args)
        raise DidataCliError(f"Unknown command: {args.command}")
    except KeyboardInterrupt:
        return 130
    except DidataCliError as exc:
        print(f"[didata] {exc}", file=sys.stderr)
        return 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="didata",
        description="Local launcher for the DataPilot frontend and backend.",
    )
    subparsers = parser.add_subparsers(dest="command")

    start_parser = subparsers.add_parser(
        "start",
        help="Start backend and frontend together in one terminal.",
    )
    start_parser.add_argument(
        "--backend-host",
        default=DEFAULT_BACKEND_HOST,
        help=f"Backend listen host (default: {DEFAULT_BACKEND_HOST}).",
    )
    start_parser.add_argument(
        "--backend-port",
        default=DEFAULT_BACKEND_PORT,
        type=int,
        help=f"Backend listen port (default: {DEFAULT_BACKEND_PORT}).",
    )
    start_parser.add_argument(
        "--frontend-host",
        default=DEFAULT_FRONTEND_HOST,
        help=f"Frontend listen host (default: {DEFAULT_FRONTEND_HOST}).",
    )
    start_parser.add_argument(
        "--frontend-port",
        default=DEFAULT_FRONTEND_PORT,
        type=int,
        help=f"Frontend listen port (default: {DEFAULT_FRONTEND_PORT}).",
    )
    start_parser.add_argument(
        "--health-timeout",
        default=DEFAULT_HEALTH_TIMEOUT,
        type=float,
        help=f"Seconds to wait for backend health before aborting (default: {DEFAULT_HEALTH_TIMEOUT}).",
    )

    return parser


def run_start(args: argparse.Namespace) -> int:
    paths = resolve_runtime_paths(Path.cwd())

    ensure_command_available(paths.npm_command)
    ensure_port_free(args.backend_port, "backend")
    ensure_port_free(args.frontend_port, "frontend")

    print(f"[didata] Repo root: {paths.repo_root}")
    print(f"[didata] Backend dir: {paths.backend_dir}")
    print(f"[didata] Frontend dir: {paths.frontend_dir}")

    backend_env = os.environ.copy()
    backend_env["PYTHONUNBUFFERED"] = "1"

    frontend_env = os.environ.copy()

    backend_process = spawn_process(
        name="backend",
        command=[
            str(paths.backend_python),
            "-m",
            "uvicorn",
            "app.main:app",
            "--reload",
            "--host",
            args.backend_host,
            "--port",
            str(args.backend_port),
        ],
        cwd=paths.backend_dir,
        env=backend_env,
    )

    try:
        wait_for_backend(
            backend_process,
            host="127.0.0.1",
            port=args.backend_port,
            timeout_seconds=args.health_timeout,
        )
    except Exception:
        terminate_process_tree(backend_process, "backend")
        raise

    frontend_process = spawn_process(
        name="frontend",
        command=[
            paths.npm_command,
            "run",
            "dev",
            "--",
            "--hostname",
            args.frontend_host,
            "--port",
            str(args.frontend_port),
        ],
        cwd=paths.frontend_dir,
        env=frontend_env,
    )

    try:
        wait_for_port(
            host="127.0.0.1",
            port=args.frontend_port,
            timeout_seconds=30.0,
            process=frontend_process,
            label="frontend",
        )
    except Exception:
        terminate_process_tree(frontend_process, "frontend")
        terminate_process_tree(backend_process, "backend")
        raise

    print_ready_banner(args.frontend_port, args.backend_port)

    exit_code = supervise_processes(backend_process, frontend_process)
    terminate_process_tree(frontend_process, "frontend")
    terminate_process_tree(backend_process, "backend")
    return exit_code


def resolve_runtime_paths(cwd: Path) -> RuntimePaths:
    repo_root = find_repo_root(cwd)
    backend_dir = repo_root / "backend"
    frontend_dir = repo_root / "frontend"

    if os.name == "nt":
        backend_python = backend_dir / ".venv" / "Scripts" / "python.exe"
        npm_command = "npm.cmd"
    else:
        backend_python = backend_dir / ".venv" / "bin" / "python"
        npm_command = "npm"

    if not backend_python.exists():
        raise DidataCliError(
            f"Backend virtualenv was not found at {backend_python}. "
            "Create it first and install backend dependencies."
        )

    node_modules = frontend_dir / "node_modules"
    if not node_modules.exists():
        raise DidataCliError(
            f"Frontend dependencies were not found at {node_modules}. "
            "Run `npm install` in the frontend directory first."
        )

    return RuntimePaths(
        repo_root=repo_root,
        backend_dir=backend_dir,
        frontend_dir=frontend_dir,
        backend_python=backend_python,
        npm_command=npm_command,
    )


def find_repo_root(start: Path) -> Path:
    current = start.resolve()
    for candidate in (current, *current.parents):
        if (candidate / "backend" / "app" / "main.py").exists() and (candidate / "frontend" / "package.json").exists():
            return candidate
    raise DidataCliError("Could not locate the didata repository root from the current directory.")


def ensure_command_available(command_name: str) -> None:
    if shutil.which(command_name) is None:
        raise DidataCliError(f"`{command_name}` is not available on PATH.")


def ensure_port_free(port: int, label: str) -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        if sock.connect_ex(("127.0.0.1", port)) == 0:
            raise DidataCliError(
                f"The {label} port {port} is already in use. Stop the existing process or choose another port."
            )


def spawn_process(
    *,
    name: str,
    command: list[str],
    cwd: Path,
    env: dict[str, str],
) -> subprocess.Popen[str]:
    creationflags = 0
    preexec_fn = None
    if os.name == "nt":
        creationflags = subprocess.CREATE_NEW_PROCESS_GROUP
    else:
        preexec_fn = os.setsid

    process = subprocess.Popen(
        command,
        cwd=cwd,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
        creationflags=creationflags,
        preexec_fn=preexec_fn,
    )

    if process.stdout is None:
        raise DidataCliError(f"Failed to capture stdout for {name}.")

    thread = threading.Thread(
        target=stream_output,
        args=(name, process.stdout),
        daemon=True,
    )
    thread.start()
    return process


def stream_output(name: str, stream) -> None:
    for line in iter(stream.readline, ""):
        print(f"[{name}] {line.rstrip()}")
    with contextlib.suppress(Exception):
        stream.close()


def wait_for_backend(
    process: subprocess.Popen[str],
    *,
    host: str,
    port: int,
    timeout_seconds: float,
) -> None:
    print(f"[didata] Waiting for backend health at http://{host}:{port}/health ...")
    deadline = time.monotonic() + timeout_seconds
    url = f"http://{host}:{port}/health"

    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise DidataCliError(f"Backend exited early with code {process.returncode}.")
        if is_healthy(url):
            return
        time.sleep(HEALTH_POLL_INTERVAL)

    raise DidataCliError(
        f"Backend did not become healthy within {timeout_seconds:.0f}s. "
        "Check the backend logs above."
    )


def wait_for_port(
    *,
    host: str,
    port: int,
    timeout_seconds: float,
    process: subprocess.Popen[str],
    label: str,
) -> None:
    print(f"[didata] Waiting for {label} to accept connections on http://{host}:{port} ...")
    deadline = time.monotonic() + timeout_seconds

    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise DidataCliError(f"{label.capitalize()} exited early with code {process.returncode}.")
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(0.5)
            if sock.connect_ex((host, port)) == 0:
                return
        time.sleep(HEALTH_POLL_INTERVAL)

    raise DidataCliError(
        f"{label.capitalize()} did not open port {port} within {timeout_seconds:.0f}s. "
        f"Check the {label} logs above."
    )


def is_healthy(url: str) -> bool:
    try:
        with urlopen(url, timeout=1.5) as response:
            return 200 <= response.status < 300
    except (OSError, URLError):
        return False


def print_ready_banner(frontend_port: int, backend_port: int) -> None:
    lan_ip = detect_lan_ip()
    print("[didata] Services are up.")
    print(f"[didata] Frontend: http://localhost:{frontend_port}")
    print(f"[didata] Backend:  http://127.0.0.1:{backend_port}")
    if lan_ip and lan_ip != "127.0.0.1":
        print(f"[didata] LAN:      http://{lan_ip}:{frontend_port}")


def detect_lan_ip() -> str | None:
    with contextlib.closing(socket.socket(socket.AF_INET, socket.SOCK_DGRAM)) as sock:
        try:
            sock.connect(("8.8.8.8", 80))
            return sock.getsockname()[0]
        except OSError:
            with contextlib.suppress(OSError):
                return socket.gethostbyname(socket.gethostname())
    return None


def supervise_processes(*processes: subprocess.Popen[str]) -> int:
    print("[didata] Press Ctrl+C to stop both services.")
    try:
        while True:
            for process, name in zip(processes, ("backend", "frontend"), strict=False):
                if process.poll() is not None:
                    print(f"[didata] {name} exited with code {process.returncode}. Shutting down the other service.")
                    return process.returncode or 0
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("[didata] Shutdown requested. Stopping services...")
        return 0


def terminate_process_tree(process: subprocess.Popen[str], name: str) -> None:
    if process.poll() is not None:
        return

    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/PID", str(process.pid), "/T", "/F"],
                check=False,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            os.killpg(os.getpgid(process.pid), signal.SIGTERM)
            process.wait(timeout=5)
    except Exception:
        with contextlib.suppress(Exception):
            process.kill()
    finally:
        with contextlib.suppress(Exception):
            process.wait(timeout=5)
