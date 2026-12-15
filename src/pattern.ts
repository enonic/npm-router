type Params = Record<string, string | undefined>;
type Capture = { name: string; index: number };

// Scan a regex one character at a time, preserving escapes and character classes.
// The outer braces of {id:[0-9]{2,4}} delimit the parameter. Inner braces
// (including quantifiers) are part of the expression.
export function compile(pattern: string): (path: string) => Params | null {
    const captures: Capture[] = [];
    let groups = 0;
    let source = '';
    let inClass = false;
    let depth = 0;

    for (let i = 0; i < pattern.length; i++) {
        const char = pattern[i];
        if (char === '\\') {
            source += pattern.slice(i, i + 2);
            i++;
            continue;
        }
        if (char === '[') inClass = true;
        if (inClass) {
            source += char;
            if (char === ']') inClass = false;
            continue;
        }

        if (char === '(') {
            if (pattern.slice(i, i + 3) === '(?<') {
                throw new SyntaxError('Named groups and lookbehind are not portable in ' + pattern);
            }
            if (pattern[i + 1] !== '?') groups++;
        }
        if (char === '{' && depth === 0) {
            const token = /^\{(\w+)([:}])/.exec(pattern.slice(i));
            if (token && !/^\d+$/.test(token[1])) {
                captures.push({ name: token[1], index: ++groups });
                i += token[0].length - 1;
                if (token[2] === '}') {
                    source += '([^/]+)';
                } else {
                    source += '(';
                    depth = 1;
                }
                continue;
            }
        } else if (char === '{') {
            depth++;
        } else if (char === '}' && depth > 0) {
            depth--;
            if (depth === 0) {
                source += ')';
                continue;
            }
        }
        source += char;
    }
    if (depth) throw new SyntaxError('Unclosed route constraint in ' + pattern);

    const regex = new RegExp('^(?:' + source + ')$');
    return path => {
        const match = regex.exec(path);
        if (!match) return null;

        const params: Params = {};
        for (const { name, index } of captures) {
            // Define an own property even for names such as __proto__.
            Object.defineProperty(params, name, {
                value: match[index], enumerable: true, writable: true, configurable: true
            });
        }
        return params;
    };
}
