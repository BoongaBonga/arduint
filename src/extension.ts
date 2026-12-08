import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import { AnsiOutputTerminal } from './outputTerminal';
import { SerialPort } from 'serialport';

let diagnosticCollection: vscode.DiagnosticCollection;
let activeProgramProcess: cp.ChildProcess | undefined;
let activeProgramDocument: vscode.TextDocument | undefined;
let programRunReserved = false;

let COMport = "";

export function activate(context: vscode.ExtensionContext) {
    //Create a COM port dropdown menu
    context.subscriptions.push(
        vscode.commands.registerCommand(
            'arduint.selectCOMPort',
            () => selectCOMPort(context)
        )
    );
    //And status bar
    createCOMPortStatusBar(context);
    //And retrieve the last COM port
    COMport = context.globalState.get<string>(
        "arduint.COMport"
    ) ?? "";

    //Create a diagnosticsCollection for arduint
    diagnosticCollection = vscode.languages.createDiagnosticCollection('Arduint');
    context.subscriptions.push(diagnosticCollection);

    //Trigger lexer check on save
    context.subscriptions.push(
        vscode.workspace.onDidSaveTextDocument(document => {
            if (document.languageId === 'arduint' && document.uri.scheme === 'file') {
                runLexerAndReportErrors(document, context);
            }
        })
    );

    // Make a 'print lexer output' command
    // Create output window for child process
    const outputTerminal = new AnsiOutputTerminal("Arduint output");
    context.subscriptions.push(outputTerminal);

    let disposable = runArduint(context, outputTerminal, 'arduint.runLexer', ["-ml", "-ds", "-dp"]);
    context.subscriptions.push(disposable);
    let disposable2 = runArduint(context, outputTerminal, 'arduint.runProgram', ["-mr"], true);
    context.subscriptions.push(disposable2);
    let disposable3 = runArduint(context, outputTerminal, 'arduint.debugProgram', ["-mr", "-ds", "-dp", "-dv"], true);
    context.subscriptions.push(disposable3);
    let disposable4 = runArduint(context, outputTerminal, 'arduint.runTerminal', ["-mr"], true, false);
    context.subscriptions.push(disposable4);
    context.subscriptions.push(
        vscode.commands.registerCommand('arduint.stopProgram', () => {
            if (!activeProgramProcess) {
                return;
            }

            outputTerminal.appendLine('\nStopping Arduint program...');
            try {
                if (!activeProgramProcess.kill('SIGINT')) {
                    outputTerminal.appendLine('Could not send an interrupt to the Arduint process.');
                }
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                outputTerminal.appendLine(`Failed to stop Arduint program: ${message}`);
            }
        })
    );

    // Provide completions
    const completionProvider =
        vscode.languages.registerCompletionItemProvider(
            'arduint',
            {
                provideCompletionItems() {
                    const suggestions: vscode.CompletionItem[] = [];

                    const keywords = [
                        'function', 'if', 'else', 'while',
                        'for', 'return', 'loop', 'xor',
                        'false', 'true', 'micros', 'µs', 
                        'ms', 's', 'm', 'h', 'as', 'to',
                        'and', 'not', 'or', 'equals', 'then',
                        'switch', 'case', 'break', 'continue',
                        'default', 'do'
                    ];

                    for (const keyword of keywords) {
                        const item = new vscode.CompletionItem(
                            keyword,
                            vscode.CompletionItemKind.Keyword
                        );

                        item.detail = 'Arduint keyword';
                        suggestions.push(item);
                    }

                    const functions = [
                        { name: 'setPin', args: ' ${1:pin} to ${2:value}', detail: 'Set any output pin'},
                        { name: 'readPin', args: ' ${1:pin}', detail: 'Read any input pin'},
                        { name: 'delay', args: ' ${1:ms}', detail: 'Pause execution'},
                        { name: 'clock', args: '()', detail: 'Get elapsed time in seconds'},
                        { name: 'print', args: ' ${1:expression}', detail: 'Print to console'},
                        { name: 'define', args: ' ${1:name} as ${2:value}', detail: 'Assign a name to a value'},
                        { name: 'for', args: '(${1:initialiser}; ${2:condition}; ${3:increment}) {\n\t${4:// Do something}\n}', detail: 'Repeat a specified amount of times.'},
                        { name: 'while', args: ' ${1:condition} {\n\t${4://Do something}\n}', detail: 'Repeat while a condition is true.'},
                        { name: 'do', args: ' {\n\t${1:// Do something}\n} while ${2:contition}', detail: 'Repeat at least once.'},
                        { name: 'loop', args: ' {\n\t${4://Do something}\n}', detail: 'Repeat forever.'},
                        { name: 'switch', args: ' ${1:value} {\n\tcase ${2:case1}: ${3://Do something}, \n\tdefault: \n}', detail: 'Execute code depending on a given value.'},
                        { name: 'prompt', args: '(${1:prompt})', detail: 'Get input from the user.'},
                        { name: 'floor', args: '(${1:number})', detail: 'Get rid of the decimals of a number.'},
                        { name: 'round', args: '(${1:number})', detail: 'Round a number.'},
                        { name: 'random', args: '(${1:lowerBound}, ${2:upperBound})', detail: 'Return a random decimal number inbetween two numbers.'},
                        { name: 'clamp', args: '(${1:value}, ${2:lower}, ${3:upper})', detail: 'Force a value to be inbetween a range.'},
                        { name: 'map', args: '(${1:value}, ${2:startLower}, ${3:startUpper}, ${4:endLower}, ${5:endUpper})', detail: 'map a value from one range to another.'},
                        { name: 'min', args: '(${1:a}, ${2:b})', detail: 'Return the smallest number of two.'},
                        { name: 'max', args: '(${1:a}, ${2:b})', detail: 'Return the biggest number of two.'},
                        { name: 'number', args: '(${1:value})', detail: 'Convert a value to a number.'},
                        { name: 'string', args: '(${1:value})', detail: 'Convert a value to a string.'},
                        { name: 'boolean', args: '(${1:value})', detail: 'Convert a value to a boolean.'},
                    ];

                    for (const fn of functions) {
                        const item = new vscode.CompletionItem(
                            fn.name,
                            vscode.CompletionItemKind.Function
                        );

                        item.detail = fn.detail;
                        item.insertText = new vscode.SnippetString(
                            `${fn.name}${fn.args}$0`
                        );

                        suggestions.push(item);
                    }

                    return suggestions;
                }
            }
        );

    context.subscriptions.push(completionProvider);
}

function runArduint(context: vscode.ExtensionContext, outputTerminal: AnsiOutputTerminal, command: string, flags: string[], isProgram = false, fromFile = true): vscode.Disposable {
    return vscode.commands.registerCommand(command, async () => {
        if (isProgram && programRunReserved) {
            vscode.window.showInformationMessage('An Arduint program is already running. Press Ctrl+C to stop it.');
            return;
        }

        const editor = vscode.window.activeTextEditor;
        if(!editor){
            vscode.window.showErrorMessage('No active file open to run through the lexer.');
            return null;
        }

        const document = editor.document;
        if (document.languageId !== 'arduint' || document.uri.scheme !== 'file') {
            vscode.window.showErrorMessage('Open a saved Arduint (.ardt) file to run through the lexer.');
            return null;
        }

        if (isProgram) {
            programRunReserved = true;
        }

        try {
            if (!(await document.save())) {
                if (isProgram) {
                    finishProgramRun();
                }
                return null;
            }

            const lexerPath = context.asAbsolutePath(path.join('bin', 'arduint.exe'));
            const filePath = document.uri.fsPath;

            outputTerminal.clear();
            outputTerminal.show(!isProgram);
            outputTerminal.appendLine(`\x1b[47m * \x1b[m Running Arduint on: ${path.basename(filePath)}...\n`);

            // Include COM port
            let child;
            if(COMport !== ""){
                if(fromFile) {child = cp.spawn(lexerPath, [...flags, filePath, "-p", COMport]);}
                else {child = cp.spawn(lexerPath, [...flags, "-p", COMport]);}
            }else{
                if(fromFile) {child = cp.spawn(lexerPath, [...flags, filePath]);}
                else {child = cp.spawn(lexerPath, [...flags]);}
            }

            if (isProgram) {
                activeProgramProcess = child;
                activeProgramDocument = document;

                let inputLine = '';
                outputTerminal.setInputHandler((data) => {
                    for (const character of data.replace(/\r\n/g, '\n')) {
                        if (character === '\x03') {
                            inputLine = '';
                            outputTerminal.append('^C\r\n');
                            void vscode.commands.executeCommand('arduint.stopProgram');
                        } else if (character === '\r' || character === '\n') {
                            outputTerminal.append('\r\n');
                            child.stdin.write(`${inputLine}\n`);
                            inputLine = '';
                        } else if (character === '\x7f' || character === '\b') {
                            if (inputLine.length > 0) {
                                inputLine = Array.from(inputLine).slice(0, -1).join('');
                                outputTerminal.append('\b \b');
                            }
                        } else if (character >= ' ') {
                            inputLine += character;
                            outputTerminal.append(character);
                        }
                    }
                });

                void vscode.commands.executeCommand(
                    'setContext',
                    'arduint.programRunning',
                    true
                );
            }

            child.stdout.on('data', (data)=>{
                outputTerminal.append(data.toString());
            });

            let stderrBuffer = '';

            child.stderr.on('data', (data) => {
                const error = data.toString();
                outputTerminal.append(`${error}`);

                stderrBuffer += error;
                if(fromFile) {diagnoseRuntimeErrors(document, stderrBuffer);}
            });

            if (isProgram) {
                child.stdin.on('error', (error) => {
                    outputTerminal.appendLine(`Failed to send input to program: ${error.message}`);
                });
            }

            child.on('error', (code) => {
                outputTerminal.appendLine(`Failed to start program: ${code.message}`);

                if (isProgram && activeProgramDocument) {
                    finishProgramRun(child);
                }
                outputTerminal.enableCloseOnKeypress("\x1b[47m * \x1b[m Terminal will be reused by tasks. Press any key to close it.");
            });

            child.on('close', (code) => {
                if (isProgram) {
                    if (fromFile) {diagnoseRuntimeErrors(document, stderrBuffer);}
                    finishProgramRun(child);
                }

                outputTerminal.appendLine(
                    `\nLexer process exited with code ${code}`
                );

                outputTerminal.enableCloseOnKeypress(
                    "\x1b[47m * \x1b[m Terminal will be reused by tasks. Press any key to close it."
                );
            });
        } catch (error) {
            if (isProgram) {
                finishProgramRun();
            }
            const message = error instanceof Error ? error.message : String(error);
            outputTerminal.appendLine(`Failed to run Arduint: ${message}`);
        }
    });
}

function finishProgramRun(child?: cp.ChildProcess) {
    if (child && activeProgramProcess !== child) {
        return;
    }

    activeProgramProcess = undefined;
    activeProgramDocument = undefined;
    programRunReserved = false;
    void vscode.commands.executeCommand('setContext', 'arduint.programRunning', false);
}

function stripAnsiEscapeCodes(output: string): string {
    return output.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '');
}

function diagnoseRuntimeErrors(
    document: vscode.TextDocument,
    error: string
) {
    const diagnostics: vscode.Diagnostic[] = [];
    const globalErrors: string[] = [];
    const plainError = stripAnsiEscapeCodes(error);

    const errorRegEx =
        /\((\d+)-(-?\d+|\?):(\d+)-(-?\d+|\?)\)\s*\[(Error|Warning)\]:\s*([\s\S]*?)(?=\r?\n\(\d+-(?:-?\d+|\?):\d+-(?:-?\d+|\?)\)\s*\[(?:Error|Warning)\]:|$)/g;

    let match;

    while ((match = errorRegEx.exec(plainError)) !== null) {
        const lineStart = parseInt(match[1], 10);
        const colStart = match[2];
        const lineEnd = parseInt(match[3], 10);
        const colEnd = match[4];

        const severity = match[5] === "Warning"
            ? vscode.DiagnosticSeverity.Warning
            : vscode.DiagnosticSeverity.Error;

        const message = match[6].trim();

        // (0-0:0-0) means there is no source location
        if (lineStart === 0 && lineEnd === 0) {
            globalErrors.push(message);
            continue;
        }

        // Convert to zero-based line numbers
        const startLine = Math.max(0, lineStart - 1);
        const endLine = Math.max(0, lineEnd - 1);

        // Ignore invalid line numbers
        if (startLine >= document.lineCount ||
            endLine >= document.lineCount) {
            globalErrors.push(message);
            continue;
        }

        // Unknown columns mean underline the entire affected line(s)
        const startColumn = colStart === "?"
            ? 0
            : Math.max(0, parseInt(colStart, 10));

        const endColumn = colEnd === "?"
            ? document.lineAt(endLine).text.length
            : Math.max(0, parseInt(colEnd, 10));

        const range = document.validateRange(
            new vscode.Range(
                startLine,
                startColumn,
                endLine,
                endColumn
            )
        );

        const diagnostic = new vscode.Diagnostic(
            range,
            message,
            severity
        );

        diagnostics.push(diagnostic);
    }

    // Apply diagnostics to the document
    diagnosticCollection.set(document.uri, diagnostics);

    // Report errors that have no source location
    for (const message of globalErrors) {
        vscode.window.showErrorMessage(message);
    }
}

function runLexerAndReportErrors(document: vscode.TextDocument, context: vscode.ExtensionContext) {
    const lexerPath = context.asAbsolutePath(path.join('bin', 'arduint.exe'));
    const filePath = document.uri.fsPath;

    cp.execFile(lexerPath, [filePath, "-ml"], (error, stdout, stderr) => {
        const diagnostics: vscode.Diagnostic[] = [];
        const plainError = stripAnsiEscapeCodes(stderr);

        if(plainError){
            const errorRegEx = /\((\d+)-(-?\d+):(\d+)-(-?\d+)\)\s*\[(Error|Warning)\]:\s*([\s\S]*?)(?=\r?\n\(\d+-(?:-?\d+):\d+-(?:-?\d+)\)\s*\[(?:Error|Warning)\]:|$)/g;
            let match;

            while ((match = errorRegEx.exec(plainError)) !== null) {
                let lineStart = Math.max(0, parseInt(match[1], 10) - 1);
                let colStart  = Math.max(0, parseInt(match[2], 10));
                let lineEnd   = Math.max(0, parseInt(match[3], 10) - 1);
                let colEnd    = Math.max(0, parseInt(match[4], 10) + 1);

                if(parseInt(match[4], 10) < 0){
                    lineStart = lineEnd = Math.max(0, Math.min(lineEnd - 1, document.lineCount - 1));
                    colStart = Math.max(0, document.lineAt(lineStart).text.length - 1);
                    colEnd = document.lineAt(lineStart).text.length;
                }
                
                const severity  = match[5] === "Warning"
                    ? vscode.DiagnosticSeverity.Warning 
                    : vscode.DiagnosticSeverity.Error;
                    
                const message   = match[6].trim();

                const range = document.validateRange(
                    new vscode.Range(lineStart, colStart, lineEnd, colEnd)
                );
                const diagnostic = new vscode.Diagnostic(range, message, severity);
                diagnostics.push(diagnostic);
            }
        }

        if (error && diagnostics.length === 0) {
            diagnosticCollection.delete(document.uri);
            vscode.window.showErrorMessage(
                `Failed to run Arduint lexer: ${stderr || error.message}`
            );
            return;
        }

        //Apply to file
        diagnosticCollection.set(document.uri, diagnostics);
    });
}


let comPortStatusBar: vscode.StatusBarItem;

function createCOMPortStatusBar(
    context: vscode.ExtensionContext
) {
    comPortStatusBar = vscode.window.createStatusBarItem(
        vscode.StatusBarAlignment.Left,
        100
    );

    comPortStatusBar.command = 'arduint.selectCOMPort';

    context.subscriptions.push(comPortStatusBar);

    updateCOMPortStatusBar(context);
}

function updateCOMPortStatusBar(
    context: vscode.ExtensionContext
) {
    const port = context.globalState.get<string>(
        "arduint.COMport"
    );

    comPortStatusBar.text = port
        ? `$(plug) Arduint: ${port}`
        : `$(plug) Arduint: No port selected`;

    comPortStatusBar.tooltip = "Click to select Arduino COM port";

    comPortStatusBar.show();
}


async function selectCOMPort(context: vscode.ExtensionContext) {

    const items = await getAvailablePorts();

    if (items.length === 0) {
        vscode.window.showWarningMessage(
            "No serial ports detected."
        );
        return;
    }

    const selected = await vscode.window.showQuickPick(
        items,
        {placeHolder: "Select your Arduino COM port"}
    );

    if (!selected) {
        return;
    }

    // Save the selected port
    COMport = selected.label;
    await context.globalState.update(
        "arduint.COMport",
        COMport
    );

    updateCOMPortStatusBar(context);

    vscode.window.showInformationMessage(
        `Selected Arduino port: ${COMport}`
    );
}

async function getAvailablePorts(): Promise<vscode.QuickPickItem[]> {
    try {
        const ports = await SerialPort.list();

        const items: vscode.QuickPickItem[] = ports.map(port => ({
            label: port.path,
            description: port.manufacturer ?? "Unknown manufacturer"
        }));

        return items;

    } catch (error) {
        vscode.window.showErrorMessage(
            `Could not retrieve COM ports: ${error}`
        );

        return [];
    }
}

export function deactivate() {}