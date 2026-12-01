export const languages = {
  js: { name: "JavaScript", file: "main.js", id: 93, sample: 'const name = "world";\n\nfunction greet(name) {\n  return `Hello, ${name}!`;\n}\n\nconsole.log(greet(name));\n' },
  py: { name: "Python", file: "main.py", id: 71, sample: 'def greet(name):\n    return f"Hello, {name}!"\n\nprint(greet("world"))\n' },
  "c++": { name: "C++", file: "main.cpp", id: 54, sample: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, world!" << std::endl;\n    return 0;\n}\n' },
  c: { name: "C", file: "main.c", id: 50, sample: '#include <stdio.h>\n\nint main(void) {\n    puts("Hello, world!");\n    return 0;\n}\n' },
  java: { name: "Java", file: "Main.java", id: 62, sample: 'class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, world!");\n    }\n}\n' },
  ts: { name: "TypeScript", file: "main.ts", id: 74, sample: 'const greetingName: string = "world";\n\nconsole.log(`Hello, ${greetingName}!`);\n' },
  go: { name: "Go", file: "main.go", id: 60, sample: 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, world!")\n}\n' },
  rust: { name: "Rust", file: "main.rs", id: 73, sample: 'fn main() {\n    println!("Hello, world!");\n}\n' },
  ruby: { name: "Ruby", file: "main.rb", id: 72, sample: 'name = "world"\nputs "Hello, #{name}!"\n' },
  php: { name: "PHP", file: "main.php", id: 68, sample: '<?php\n\n$name = "world";\necho "Hello, $name!\\n";\n' },
} as const;

export type Language = keyof typeof languages;
export const languageKeys = Object.keys(languages) as Language[];
