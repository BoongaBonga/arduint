import * as vscode from 'vscode';

export class AnsiOutputTerminal {
    private writeEmitter = new vscode.EventEmitter<string>();
    private closeEmitter = new vscode.EventEmitter<number | void>();
    private terminal: vscode.Terminal | undefined;
    private isOpen = false;
    private buffer: string[] = [];
    private closeOnNextKeypress = false;
    private inputHandler: ((data: string) => void) | undefined;

    constructor(private name: string) {}

    public show(preserveFocus = true): void {
        // Reset the close trigger whenever the terminal is reused for a new run
        this.closeOnNextKeypress = false;

        if (!this.terminal || this.terminal.exitStatus !== undefined) {
            const pty: vscode.Pseudoterminal = {
                onDidWrite: this.writeEmitter.event,
                onDidClose: this.closeEmitter.event,
                open: () => {
                    this.isOpen = true;
                    for (const chunk of this.buffer) {
                        this.writeEmitter.fire(chunk);
                    }
                    this.buffer = [];
                },
                close: () => {
                    this.isOpen = false;
                    this.terminal = undefined;
                    this.closeOnNextKeypress = false;
                    this.inputHandler = undefined;
                },
                handleInput: (data: string) => {
                    // Fires whenever the user types anything while the terminal is focused
                    if (this.closeOnNextKeypress) {
                        this.closeOnNextKeypress = false;
                        this.close();
                        return;
                    }

                    this.inputHandler?.(data);
                }
            };

            this.terminal = vscode.window.createTerminal({
                name: this.name,
                pty
            });
        }
        this.terminal.show(preserveFocus);
    }

    // Use append() for raw stdout/stderr chunks so mid-line chunks aren't split
    public append(text: string): void {
        const formatted = text.replace(/\r?\n/g, '\r\n');
        if (this.isOpen) {
            this.writeEmitter.fire(formatted);
        } else {
            this.buffer.push(formatted);
        }
    }

    public appendLine(text: string): void {
        this.append(text + '\n');
    }

    public setInputHandler(handler: ((data: string) => void) | undefined): void {
        this.inputHandler = handler;
    }

    public clear(): void {
        this.closeOnNextKeypress = false;
        if (this.isOpen) {
            this.writeEmitter.fire('\x1b[2J\x1b[3J\x1b[H');
        } else {
            this.buffer = [];
        }
    }

    public enableCloseOnKeypress(prompt = '\r\n\x1b[90mPress any key to close this terminal...\x1b[0m'): void {
        this.inputHandler = undefined;
        if (prompt) {
            this.append(prompt);
        }
        this.closeOnNextKeypress = true;
        // Focus the terminal so the user can press a key immediately without clicking it first
        this.terminal?.show(false);
    }

    public close(): void {
        this.closeEmitter.fire();
        this.terminal?.dispose();
        this.terminal = undefined;
        this.isOpen = false;
        this.inputHandler = undefined;
    }

    public dispose(): void {
        this.close();
        this.writeEmitter.dispose();
        this.closeEmitter.dispose();
    }
}
