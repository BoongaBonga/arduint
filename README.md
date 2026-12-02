# arduint README

This extension adds support for the Arduint language into vscode.
Arduint is a programming language designed specifically to make programming Arduino more accessible to people, while not having to play with blocks like babies.

## Features

This language features a built-in runtime so you can easily run and test your code with just the click of a button.

How it works:

To make a program:
you firstly create a new file with the '.ardt' file extension.
![make program file](images/makeFile.png)

Afterwards, you can start writing code. Try out this example script for a blinking LED:
![write program](images/writeProgram.png)

Once you're done, select an Arduino COM port in the bottom-left task bar.
![select port](images/selectPort.png)

To run your program now, simply click on the "run" button in the top-right or press ctrl+alt+R
(while being focussed on your program document with your cursor.)
![run program](images/runProgramBtn.png)

And finally, once you're done with running your program you can press the stop button next to it to close down, or simply press ctrl+C with your cursor focussed on your program document.
![close program](images/closeProgram.png)

## Requirements

Only works on Windows for now.

## Known Issues

When declaring variables in branch statements (if/else/switch/...), if blocks ('{}') are not used it will lead to parsing errors due to my primitive parser at the moment. This will be fixed in the near future.

## Release Notes

First release, very early and still lots of bugs i assume.

### 0.0.3

Fixed a critical bug that wouldn't allow you to upload stuff to the Arduino

### 0.0.1

Initial release of Arduint.

- Running VM
- Basic error detection

## Following extension guidelines

Ensure that you've read through the extensions guidelines and follow the best practices for creating your extension.

- [Extension Guidelines](https://code.visualstudio.com/api/references/extension-guidelines)

## Working with Markdown

You can author your README using Visual Studio Code. Here are some useful editor keyboard shortcuts:

- Split the editor (`Cmd+\` on macOS or `Ctrl+\` on Windows and Linux).
- Toggle preview (`Shift+Cmd+V` on macOS or `Shift+Ctrl+V` on Windows and Linux).
- Press `Ctrl+Space` (Windows, Linux, macOS) to see a list of Markdown snippets.

## For more information

- [Visual Studio Code's Markdown Support](http://code.visualstudio.com/docs/languages/markdown)
- [Markdown Syntax Reference](https://help.github.com/articles/markdown-basics/)

**Enjoy!**
