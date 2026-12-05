const line = (value) => `${value}\n`;
const hole = (id, code) => `<<${id}>>${code}<</${id}>>`;
const markedBlock = (id, code) => hole(id, `\n${code}\n`);
const inputs = (raw, expected) => ({ input: raw, expected });
const pad = (n) => ' '.repeat(n);

function program(name, body, methods = '', usesInput = false) {
  const imports = usesInput ? 'import java.util.Scanner;\n\n' : '';
  return `${imports}class ${name} {\n${methods}${methods ? '\n\n' : ''}    public static void main(String[] args) {\n${body}\n    }\n}\n`;
}

const scanner = '        Scanner stdIn = new Scanner(System.in);';
const getInt = (name) => `        int ${name} = stdIn.nextInt();`;
const arrays = `${scanner}\n${getInt('n')}\n        int[] a = new int[n];\n        for (int i = 0; i < n; i++)\n            a[i] = stdIn.nextInt();`;
const arrayInput = (a) => `${a.length}\n${a.join(' ')}\n`;
const printArray = `        for (int i = 0; i < a.length; i++) {\n            if (i > 0) System.out.print(" ");\n            System.out.print(a[i]);\n        }\n        System.out.println();`;

function edition(instruction, code, cases, rounds, hint) {
  return { instruction, code, cases, rounds, hint };
}

function question(id, title, pages, pdfPage, className, book, exam) {
  return { id, title, pages, pdfPage, className, book, exam };
}

function maximum(exam) {
  const values = exam ? ['a', 'b', 'c', 'd'] : ['a', 'b', 'c'];
  const checks = values.slice(1).map((v) => `        if (${v} > max) max = ${v};`).join('\n');
  const code = program('Max3', `${scanner}\n${values.map(getInt).join('\n')}\n${hole('start', '        int max = a;')}\n${hole('compare', checks)}\n        System.out.println(max);`, '', true);
  const cases = (exam ? [[-4, -2, -7, -1], [7, 7, 7, 7], [9, 7, 3, 1]] : [[1, 3, 2], [-4, -2, -7], [5, 5, 5]])
    .map((a) => inputs(line(a.join(' ')), line(Math.max(...a))));
  return edition(`정수 ${values.length}개를 읽고 최댓값을 한 줄에 출력하세요. if문을 사용하세요.`, code, cases,
    [['compare'], ['start'], ['start', 'compare']], '첫 번째 값을 출발점으로 두고 나머지 값을 하나씩 비교해 보세요.');
}

function sum(exam) {
  if (exam) {
    const method = `    static int sumof(int a, int b) {\n${hole('range', '        int min = Math.min(a, b);\n        int max = Math.max(a, b);')}\n        int sum = 0;\n${hole('sum', '        for (int i = min; i <= max; i++)\n            sum += i;')}\n        return sum;\n    }`;
    return edition('Q9 연습입니다. a와 b 사이의 모든 정수를 더해 출력하세요. 두 끝값을 포함하며, 두 정수의 입력 순서는 바뀔 수 있습니다.',
      program('SumFor', `${scanner}\n${getInt('a')}\n${getInt('b')}\n        System.out.println(sumof(a, b));`, method, true),
      [inputs('6 4\n', '15\n'), inputs('3 5\n', '12\n'), inputs('-2 -2\n', '-2\n')],
      [['sum'], ['range'], ['range', 'sum']], '시작값과 끝값을 정한 뒤 두 끝값을 모두 더하세요.');
  }
  const code = program('SumFor', `${scanner}\n${getInt('n')}\n        int sum = 0;\n        for (int i = 1; i <= n; i++) {\n${hole('sum', '            sum += i;')}\n            System.out.print(i);\n${hole('separator', '            if (i < n) System.out.print(" + ");')}\n        }\n        System.out.println(" = " + sum);`, '', true);
  return edition('Q7 연습입니다. 1부터 n까지 더하는 식과 합을 한 줄에 출력하세요. n은 양의 정수입니다.', code,
    [7, 1, 10].map((n) => {
      const a = Array.from({ length: n }, (_, i) => i + 1);
      return inputs(line(n), line(`${a.join(' + ')} = ${(n * (n + 1)) / 2}`));
    }), [['separator'], ['sum'], ['sum', 'separator']], '기호를 출력할지 판단할 때 마지막 숫자를 출력하는 순간의 i를 확인해 보세요.');
}

function triangle(shape, exam) {
  const right = shape[0] === 'R';
  const grows = shape[1] === 'B';
  const stars = grows ? 'i' : 'n - i + 1';
  const spaces = grows ? 'n - i' : 'i - 1';
  const indentation = right ? `${hole('spaces', `            for (int j = 1; j <= ${spaces}; j++)\n                System.out.print(' ');`)}\n` : '';
  const body = `        for (int i = 1; i <= n; i++) {\n${indentation}${hole('stars', `            for (int j = 1; j <= ${stars}; j++)\n                System.out.print('*');`)}\n${hole('newline', '            System.out.println();')}\n        }`;
  const code = program(`Triangle${shape}`, `${scanner}\n${getInt('n')}\n        triangle${shape}(n);`,
    `    static void triangle${shape}(int n) {${exam ? markedBlock('body', body.replaceAll(/<<\/?\w+>>/g, '')) : `\n${body}\n`}    }`, true);
  const cases = (exam ? [6, 3, 1] : [4, 1, 5]).map((n) => {
    const rows = Array.from({ length: n }, (_, i) => {
      const count = grows ? i + 1 : n - i;
      return `${right ? pad(n - count) : ''}${'*'.repeat(count)}`;
    });
    return inputs(line(n), line(rows.join('\n')));
  });
  return edition(`Q15 연습입니다. 양의 정수 n을 받아 예시와 같은 높이 n의 삼각형을 출력하세요. 각 줄 앞의 공백도 출력에 포함됩니다.`, code, cases,
    exam ? [['body']] : [['stars'], [right ? 'spaces' : 'newline'], right ? ['spaces', 'stars', 'newline'] : ['stars', 'newline']],
    right ? '한 줄에서 공백 수와 별 수를 더하면 항상 n입니다.' : '첫 줄과 마지막 줄의 별 수를 먼저 비교해 보세요.');
}

function arrayInit(exam) {
  const values = exam ? [0, 37, 51, 0, 74] : [1, 2, 3, 4, 5];
  const init = exam ? 'int[] a = new int[5];\n        a[1] = 37;\n        a[2] = 51;\n        a[4] = a[1] * 2;' : 'int[] a = {1, 2, 3, 4, 5};';
  const code = program('IntArrayInit', `${hole('declare', `        ${init}`)}\n\n${hole('loop', '        for (int i = 0; i < a.length; i++)')}\n${hole('print', '            System.out.println("a[" + i + "] = " + a[i]);')}`);
  return edition(exam ? '길이 5인 int 배열을 만들고 1, 2, 4번 인덱스에 값을 대입하세요. 0번과 3번에는 초기값이 그대로 남도록 하세요.' : '배열 초기화로 1부터 5까지 저장하고, 각 인덱스와 값을 한 줄씩 출력하세요.', code,
    [inputs('', line(values.map((v, i) => `a[${i}] = ${v}`).join('\n')))],
    [['loop', 'print'], ['declare'], ['declare', 'loop', 'print']], '마지막 인덱스는 배열 길이보다 1 작습니다.');
}

function maxArray(exam) {
  const method = `    static int maxOf(int[] a) {\n${hole('initial', '        int max = a[0];')}\n${hole('loop', '        for (int i = 1; i < a.length; i++)\n            if (a[i] > max)\n                max = a[i];')}\n        return max;\n    }`;
  const cases = (exam ? [[-11, -8, -6, -9], [-3], [2, 3, 3]] : [[172, 153, 192, 140, 165], [11], [42, 41]])
    .map((a) => inputs(arrayInput(a), line(Math.max(...a))));
  return edition('배열 길이와 원소를 읽고 최댓값을 한 줄에 출력하세요. 배열에는 원소가 하나 이상 있습니다.',
    program('MaxOfArray', `${arrays}\n        System.out.println(maxOf(a));`, method, true), cases,
    [['loop'], ['initial'], ['initial', 'loop']], '모든 원소가 음수인 경우를 생각해 보세요.');
}

function reverse(exam) {
  const methods = `    static void swap(int[] a, int idx1, int idx2) {\n${hole('swap', '        int t = a[idx1];\n        a[idx1] = a[idx2];\n        a[idx2] = t;')}\n    }\n\n    static void reverse(int[] a) {\n${hole('reverse', '        for (int i = 0; i < a.length / 2; i++)\n            swap(a, i, a.length - i - 1);')}\n    }`;
  const cases = (exam ? [[5, 10, 73, 2, -5, 42], [2, 1], [1]] : [[10, 73, 2, -5, 42], [7, 3, 7], [5]])
    .map((a) => inputs(arrayInput(a), line([...a].reverse().join(' '))));
  return edition('배열의 첫 요소와 마지막 요소부터 교환해 순서를 뒤집으세요. 뒤집은 배열을 공백으로 구분해 한 줄로 출력하세요.',
    program('ReverseArray', `${arrays}\n        reverse(a);\n${printArray}`, methods, true), cases,
    [['reverse'], ['swap'], ['swap', 'reverse']], '길이 5일 때 인덱스 0, 1이 각각 어느 인덱스와 짝이 되는지 적어 보세요.');
}

function conversion(exam) {
  const methods = `    static int cardConvR(int x, int r, char[] d) {\n        int digits = 0;\n        String dchar = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";\n        do {\n${hole('divide', '            d[digits++] = dchar.charAt(x % r);\n            x /= r;')}\n        } while (x != 0);\n        return digits;\n    }`;
  const main = `${scanner}\n${getInt('no')}\n${getInt('cd')}\n        char[] cno = new char[32];\n        int dno = cardConvR(no, cd, cno);\n${hole('display', '        for (int i = dno - 1; i >= 0; i--)\n            System.out.print(cno[i]);')}\n        System.out.println();`;
  const cases = (exam ? [[255, 16], [35, 36], [59, 8], [0, 2]] : [[59, 2], [59, 16], [0, 2]])
    .map(([x, r]) => inputs(line(`${x} ${r}`), line(x.toString(r).toUpperCase())));
  return edition('음이 아닌 정수와 진수(2~36)를 입력받고 변환한 값을 출력하세요. 나머지부터 배열에 저장한 뒤 높은 자리부터 출력합니다.',
    program('CardConvRev', main, methods, true), cases,
    [['divide'], ['display'], ['divide', 'display']], '나머지는 배열에 들어가는 문자, 몫은 다음 반복에 사용할 숫자입니다.');
}

function primeOutput(limit, version) {
  const found = [];
  let count = 0;
  if (version === 2 && limit >= 2) found.push(2);
  for (let n = version === 1 ? 2 : 3; n <= limit; n += version) {
    const candidates = version === 1 ? Array.from({ length: n - 2 }, (_, i) => i + 2) : found.slice(1);
    let composite = false;
    for (const i of candidates) {
      count++;
      if (n % i === 0) { composite = true; break; }
    }
    if (!composite) found.push(n);
  }
  return [...found, `나눗셈을 수행한 횟수 : ${count}`, ''].join('\n');
}

function primes(version, exam) {
  const code1 = `        int counter = 0;\n        for (int n = 2; n <= ${exam ? 'limit' : '1000'}; n++) {\n            int i;\n${hole('test', '            for (i = 2; i < n; i++) {\n                counter++;\n                if (n % i == 0)\n                    break;\n            }')}\n${hole('accept', '            if (n == i)\n                System.out.println(n);')}\n        }`;
  const code2 = `        int counter = 0;\n        int ptr = 0;\n        int[] prime = new int[500];\n${hole('seed', '        prime[ptr++] = 2;')}\n        for (int n = 3; n <= ${exam ? 'limit' : '1000'}; n += 2) {\n            int i;\n${hole('test', '            for (i = 1; i < ptr; i++) {\n                counter++;\n                if (n % prime[i] == 0)\n                    break;\n            }')}\n${hole('accept', '            if (ptr == i)\n                prime[ptr++] = n;')}\n        }\n        for (int i = 0; i < ptr; i++)\n            System.out.println(prime[i]);`;
  const main = `${exam ? `${scanner}\n${getInt('limit')}\n` : ''}${version === 1 ? code1 : code2}\n        System.out.println("나눗셈을 수행한 횟수 : " + counter);`;
  return edition(`${exam ? '입력받은 상한(2 이상 1,000 이하)' : '1,000'} 이하의 소수를 한 줄에 하나씩 출력하세요. 마지막 줄에는 나눗셈 횟수를 출력합니다.`,
    program(`PrimeNumber${version}`, main, '', exam),
    (exam ? [20, 2, 49] : [1000]).map((n) => inputs(exam ? line(n) : '', primeOutput(n, version))),
    [['test'], ['accept'], version === 1 ? ['test', 'accept'] : ['seed', 'test', 'accept']],
    version === 1 ? '중간에 break 했을 때와 끝까지 반복했을 때의 i 값을 비교해 보세요.' : 'ptr은 지금까지 저장한 소수의 개수입니다. 검사 대상은 홀수입니다.');
}

function enhancedFor(exam) {
  const init = exam ? `${scanner}\n${getInt('n')}\n        double[] a = new double[n];\n        for (int i = 0; i < a.length; i++)\n            a[i] = stdIn.nextDouble();` : '        double[] a = {1.0, 2.0, 3.0, 4.0, 5.0};';
  const main = `${init}\n        for (int i = 0; i < a.length; i++)\n            System.out.println("a[" + i + "] = " + a[i]);\n${hole('start', '        double sum = 0;')}\n${hole('loop', '        for (double i : a)\n            sum += i;')}\n        System.out.println("모든 요소의 합은 " + sum + "입니다.");`;
  const decimal = (n) => Number.isInteger(n) ? n.toFixed(1) : String(n);
  const cases = (exam ? [[2.5, -1, 4], [0], [-1.5, -2.5]] : [[1, 2, 3, 4, 5]])
    .map((a) => inputs(exam ? arrayInput(a) : '', line([...a.map((v, i) => `a[${i}] = ${decimal(v)}`), `모든 요소의 합은 ${decimal(a.reduce((s, n) => s + n, 0))}입니다.`].join('\n'))));
  return edition('배열의 각 값을 표시하고, 확장 for문을 사용해 합계를 출력하세요.', program('ArraySumForIn', main, '', exam), cases,
    [['loop'], ['start'], ['start', 'loop']], '확장 for에서 반복 변수에는 인덱스가 아니라 배열의 값이 들어갑니다.');
}

function physical(exam) {
  const fixed = [[162, 0.3], [173, 0.7], [175, 2.0], [171, 1.5], [168, 0.4], [174, 1.2], [169, 0.8]];
  const method = `    static final int VMAX = 21;\n\n    static class PhyscData {\n        String name;\n        int height;\n        double vision;\n        PhyscData(String name, int height, double vision) {\n${hole('fields', '            this.name = name;\n            this.height = height;\n            this.vision = vision;')}\n        }\n    }\n\n    static double aveHeight(PhyscData[] dat) {\n${hole('average', '        double sum = 0;\n        for (int i = 0; i < dat.length; i++)\n            sum += dat[i].height;\n        return sum / dat.length;')}\n    }\n\n    static void distVision(PhyscData[] dat, int[] dist) {\n${hole('distribution', '        for (int i = 0; i < dat.length; i++)\n            if (dat[i].vision >= 0.0 && dat[i].vision <= (VMAX - 1) / 10.0)\n                dist[(int) (dat[i].vision * 10)]++;')}\n    }`;
  const init = exam ? `${scanner}\n${getInt('n')}\n        PhyscData[] x = new PhyscData[n];\n        for (int i = 0; i < x.length; i++)\n            x[i] = new PhyscData(stdIn.next(), stdIn.nextInt(), stdIn.nextDouble());` :
    `        PhyscData[] x = {\n${fixed.map(([h, v], i) => `            new PhyscData("학생${i + 1}", ${h}, ${v.toFixed(1)})`).join(',\n')}\n        };`;
  const main = `${init}\n        int[] vdist = new int[VMAX];\n        System.out.printf("평균 키 : %.1f cm%n", aveHeight(x));\n        distVision(x, vdist);\n        System.out.println("시력 분포");\n        for (int i = 0; i < VMAX; i++)\n            System.out.printf("%.1f~ : %d명%n", i / 10.0, vdist[i]);`;
  const cases = (exam ? [[[160, 0.3], [175, 0.3], [175, 2]], [[168, 0.0]], [[155, 0.8], [166, 1.4]]] : [fixed]).map((data) => {
    const counts = Array(21).fill(0);
    for (const [, vision] of data) counts[Math.round(vision * 10)]++;
    const avg = data.reduce((s, [h]) => s + h, 0) / data.length;
    const expected = line([`평균 키 : ${avg.toFixed(1)} cm`, '시력 분포', ...counts.map((n, i) => `${(i / 10).toFixed(1)}~ : ${n}명`)].join('\n'));
    const input = exam ? line([data.length, ...data.map(([h, v], i) => `학생${i + 1} ${h} ${v}`)].join('\n')) : '';
    return inputs(input, expected);
  });
  return edition(`신체검사 데이터에서 평균 키와 0.0부터 2.0까지의 시력 분포를 출력하세요.${exam ? ' 입력은 인원수와 각 사람의 이름, 키, 시력입니다. 시력은 0.1 단위입니다.' : ' 데이터 배열은 주어집니다.'}`,
    program('PhysicalExamination', main, method, exam), cases,
    [['average'], ['distribution'], ['fields'], ['average', 'distribution']], '늘려야 할 배열 칸을 고르려면 시력 0.3이 어떤 인덱스가 되어야 하는지 생각해 보세요.');
}

const triangles = [
  ['RB', '오른쪽 아래'], ['LU', '왼쪽 위'], ['RU', '오른쪽 위'], ['LB', '왼쪽 아래'],
].map(([shape, label]) => question(`triangle-${shape.toLowerCase()}`, `삼각형 · ${label}`, '40', 40, `Triangle${shape}`, triangle(shape, false), triangle(shape, true)));

export const bank = [
  question('max-three', '정수의 최댓값', '13', 2, 'Max3', maximum(false), maximum(true)),
  question('sum-range', '정수의 합', '30', 32, 'SumFor', sum(false), sum(true)),
  ...triangles,
  question('array-init', '배열 초기화', '47', 47, 'IntArrayInit', arrayInit(false), arrayInit(true)),
  question('array-max', '배열의 최댓값', '49~52', 49, 'MaxOfArray', maxArray(false), maxArray(true)),
  question('array-reverse', '배열 뒤집기', '58~60', 58, 'ReverseArray', reverse(false), reverse(true)),
  question('radix', '기수 변환', '67~70', 69, 'CardConvRev', conversion(false), conversion(true)),
  question('prime-1', '소수 나열 버전 1', '72', 74, 'PrimeNumber1', primes(1, false), primes(1, true)),
  question('prime-2', '소수 나열 버전 2', '75', 77, 'PrimeNumber2', primes(2, false), primes(2, true)),
  question('array-sum', '확장 for문으로 배열 합', '88', 90, 'ArraySumForIn', enhancedFor(false), enhancedFor(true)),
  question('physical', '평균 키와 시력 분포', '91~92', 93, 'PhysicalExamination', physical(false), physical(true)),
];

export const cleanCode = (source) => source.replaceAll(/<<\/?\w+>>/g, '');

export function makeBlank(edition, round) {
  const group = edition.rounds[round];
  if (!group) throw new RangeError('Unknown blank group');
  let blanks = 0;
  const source = edition.code.replaceAll(/<<(\w+)>>([\s\S]*?)<<\/\1>>/g, (_, id, block) => {
    if (!group.includes(id)) return block;
    const indent = block.match(/^[\t ]+/m)?.[0] ?? '        ';
    blanks++;
    return `${block.startsWith('\n') ? '\n' : ''}${indent}// [빈칸 ${blanks}] 여기에 코드를 작성하세요.${block.endsWith('\n') ? '\n' : ''}`;
  });
  if (blanks !== group.length) throw new Error('One or more blank blocks are missing');
  return source;
}
