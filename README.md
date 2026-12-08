# Arduint Language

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

Or alternatively:

You can just hop into programming with the terminal mode, allowing you to instantly execute your code!
![terminal mode](images/terminalMode.png)

## Requirements

Only works on Windows for now.

## Known Issues

None as of yet.

## Release Notes

**`NEW`** Functions: use functions to reuse code!

**`NEW`** Terminal mode:
Allowing you to use a terminal interface to test out your programs quickly.

**`PATCH`** and an issue with declaring variables inside of places they shouldn't has been patched.

### 0.1.0

- **`NEW` Functions** are here!

  ```js
  function add(a, b) {
    return a + b;
  }
  ```

- **`NEW` Terminal** mode!

  ```bash
  > print "Hello, world!"
  ```

- **`NEW`** Cool **native** functions:

  ```js
  clock(); // Gets the time in seconds since program start
  prompt("str"); // Asks the user to input something
  floor(v); // Floors a value
  round(v); // Rounds a value
  clamp(v, lower, upper); // Clamps a value in a range
  map(v, startL, startU, endL, endU); // Maps a value from one range to another
  min(a, b); // Returns the minimum
  max(a, b); // Returns the maximum
  random(lower, upper); // Returns a random value in a range
  number(v); // Converts a value to a number
  string(v); // Converts a value to a string
  boolean(v); // Converts a value to a boolean
  error("msg"); // Reports an error
  ```

### 0.0.4

Fixed the previous fix 🙃

### 0.0.3

Fixed a critical bug that wouldn't allow you to upload stuff to the Arduino

### 0.0.2

Variable access has improved and some flashing to the arduino of the Arduint VM.

### 0.0.1

Initial release of Arduint.

- Running VM
- Basic error detection

**Enjoy!**
