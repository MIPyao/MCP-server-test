import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { randomUUID, createHash } from "crypto";
import { z } from "zod";

const server = new McpServer({
  name: "MIPYao-dev-toolbox",
  title: "开发者工具箱",
  version: "1.0.0",
});

// 1. UUID生成器
server.registerTool(
  "generate_uuid",
  {
    title: "UUID生成器",
    description: "生成UUID（通用唯一标识符）",
    inputSchema: {
      count: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .default(1)
        .describe("要生成的UUID数量（默认1个）"),
    },
  },
  async ({ count = 1 }) => {
    const uuids = Array.from({ length: count }, () => randomUUID());
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              uuids,
              count: uuids.length,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// 2. 时间戳转换器
server.registerTool(
  "timestamp_converter",
  {
    title: "时间戳转换器",
    description: "在时间戳和日期时间之间转换",
    inputSchema: {
      timestamp: z
        .number()
        .min(0)
        .optional()
        .describe("Unix时间戳（秒或毫秒）"),
      datetime: z
        .string()
        .datetime()
        .optional()
        .describe("ISO格式的日期时间字符串"),
      format: z
        .enum(["timestamp", "datetime"])
        .optional()
        .describe("输出格式：'timestamp' 或 'datetime'"),
    },
  },
  async ({ timestamp, datetime, format } = {}) => {
    if (timestamp !== undefined) {
      const ts = timestamp < 1e12 ? timestamp * 1000 : timestamp; // 处理秒和毫秒
      const date = new Date(ts);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                timestamp: timestamp,
                datetime: date.toISOString(),
                local: date.toLocaleString("zh-CN"),
                unix_seconds: Math.floor(ts / 1000),
                unix_milliseconds: ts,
              },
              null,
              2
            ),
          },
        ],
      };
    }

    if (datetime) {
      const date = new Date(datetime);
      const ts = date.getTime();
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                datetime: datetime,
                timestamp_seconds: Math.floor(ts / 1000),
                timestamp_milliseconds: ts,
                iso: date.toISOString(),
                local: date.toLocaleString("zh-CN"),
              },
              null,
              2
            ),
          },
        ],
      };
    }

    // 如果没有输入，返回当前时间
    const now = new Date();
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              current_timestamp_seconds: Math.floor(now.getTime() / 1000),
              current_timestamp_milliseconds: now.getTime(),
              current_datetime: now.toISOString(),
              current_local: now.toLocaleString("zh-CN"),
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// 3. Base64编码/解码
server.registerTool(
  "base64_converter",
  {
    title: "Base64编码/解码",
    description: "Base64编码或解码文本",
    inputSchema: {
      text: z.string().min(1).describe("要编码或解码的文本"),
      operation: z
        .enum(["encode", "decode"])
        .describe("操作类型：'encode' 编码 或 'decode' 解码"),
    },
  },
  async ({ text, operation }) => {
    try {
      if (operation === "encode") {
        const encoded = Buffer.from(text, "utf-8").toString("base64");
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  original: text,
                  encoded: encoded,
                },
                null,
                2
              ),
            },
          ],
        };
      } else {
        const decoded = Buffer.from(text, "base64").toString("utf-8");
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  original: text,
                  decoded: decoded,
                },
                null,
                2
              ),
            },
          ],
        };
      }
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                error: "操作失败",
                message: error.message,
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  }
);

// 4. 颜色格式转换器
server.registerTool(
  "color_converter",
  {
    title: "颜色格式转换器",
    description: "在不同颜色格式之间转换（HEX、RGB、HSL）",
    inputSchema: {
      hex: z
        .string()
        .regex(/^#?[0-9A-Fa-f]{6}$/)
        .optional()
        .describe("HEX颜色值（如 #FF5733 或 FF5733）"),
      rgb: z
        .string()
        .regex(
          /^(rgb\s*\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)|\d+\s*,\s*\d+\s*,\s*\d+)$/
        )
        .optional()
        .describe("RGB颜色值（如 rgb(255, 87, 51) 或 255,87,51）"),
      hsl: z
        .string()
        .optional()
        .describe("HSL颜色值（如 hsl(9, 100%, 60%) 或 9,100,60）"),
    },
  },
  async ({ hex, rgb, hsl } = {}) => {
    // HEX转RGB
    const hexToRgb = (hex) => {
      const cleanHex = hex.replace("#", "");
      const r = parseInt(cleanHex.substring(0, 2), 16);
      const g = parseInt(cleanHex.substring(2, 4), 16);
      const b = parseInt(cleanHex.substring(4, 6), 16);
      return { r, g, b };
    };

    // RGB转HEX
    const rgbToHex = (r, g, b) => {
      return `#${[r, g, b]
        .map((x) => {
          const hex = x.toString(16);
          return hex.length === 1 ? "0" + hex : hex;
        })
        .join("")}`;
    };

    // RGB转HSL
    const rgbToHsl = (r, g, b) => {
      r /= 255;
      g /= 255;
      b /= 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      let h,
        s,
        l = (max + min) / 2;

      if (max === min) {
        h = s = 0;
      } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r:
            h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
            break;
          case g:
            h = ((b - r) / d + 2) / 6;
            break;
          case b:
            h = ((r - g) / d + 4) / 6;
            break;
        }
      }
      return {
        h: Math.round(h * 360),
        s: Math.round(s * 100),
        l: Math.round(l * 100),
      };
    };

    try {
      if (hex) {
        const rgb = hexToRgb(hex);
        const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  hex: hex.startsWith("#") ? hex : `#${hex}`,
                  rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
                  rgb_values: rgb,
                  hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
                  hsl_values: hsl,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      if (rgb) {
        const match = rgb.match(/(\d+),\s*(\d+),\s*(\d+)/);
        if (match) {
          const r = parseInt(match[1]);
          const g = parseInt(match[2]);
          const b = parseInt(match[3]);
          const hex = rgbToHex(r, g, b);
          const hsl = rgbToHsl(r, g, b);
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    rgb: `rgb(${r}, ${g}, ${b})`,
                    rgb_values: { r, g, b },
                    hex: hex,
                    hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
                    hsl_values: hsl,
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                error: "请提供有效的颜色值（hex、rgb或hsl）",
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                error: "颜色转换失败",
                message: error.message,
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  }
);

// 5. 随机密码生成器
server.registerTool(
  "generate_password",
  {
    title: "随机密码生成器",
    description: "生成随机密码",
    inputSchema: {
      length: z
        .number()
        .int()
        .min(1)
        .max(128)
        .optional()
        .default(16)
        .describe("密码长度（默认16）"),
      include_uppercase: z
        .boolean()
        .optional()
        .default(true)
        .describe("包含大写字母（默认true）"),
      include_lowercase: z
        .boolean()
        .optional()
        .default(true)
        .describe("包含小写字母（默认true）"),
      include_numbers: z
        .boolean()
        .optional()
        .default(true)
        .describe("包含数字（默认true）"),
      include_symbols: z
        .boolean()
        .optional()
        .default(true)
        .describe("包含特殊字符（默认true）"),
      count: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .default(1)
        .describe("生成密码数量（默认1个）"),
    },
  },
  async ({
    length = 16,
    include_uppercase = true,
    include_lowercase = true,
    include_numbers = true,
    include_symbols = true,
    count = 1,
  } = {}) => {
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const lowercase = "abcdefghijklmnopqrstuvwxyz";
    const numbers = "0123456789";
    const symbols = "!@#$%^&*()_+-=[]{}|;:,.<>?";

    let charset = "";
    if (include_uppercase) charset += uppercase;
    if (include_lowercase) charset += lowercase;
    if (include_numbers) charset += numbers;
    if (include_symbols) charset += symbols;

    if (!charset) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                error: "至少需要选择一种字符类型",
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }

    const passwords = Array.from({ length: count }, () => {
      return Array.from({ length }, () => {
        return charset[Math.floor(Math.random() * charset.length)];
      }).join("");
    });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              passwords,
              count: passwords.length,
              length,
              options: {
                include_uppercase,
                include_lowercase,
                include_numbers,
                include_symbols,
              },
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// 6. 哈希生成器
server.registerTool(
  "generate_hash",
  {
    title: "哈希生成器",
    description: "生成文本的哈希值（MD5、SHA256、SHA512等）",
    inputSchema: {
      text: z.string().min(1).describe("要哈希的文本"),
      algorithm: z
        .enum(["md5", "sha1", "sha256", "sha512"])
        .optional()
        .default("sha256")
        .describe("哈希算法"),
    },
  },
  async ({ text, algorithm = "sha256" }) => {
    try {
      const hash = createHash(algorithm).update(text).digest("hex");
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                text: text,
                algorithm: algorithm,
                hash: hash,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                error: "哈希生成失败",
                message: error.message,
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  }
);

// 7. JSON格式化
server.registerTool(
  "format_json",
  {
    title: "JSON格式化",
    description: "格式化或验证JSON字符串",
    inputSchema: {
      json: z.string().min(1).describe("要格式化的JSON字符串"),
      indent: z
        .number()
        .int()
        .min(0)
        .max(10)
        .optional()
        .default(2)
        .describe("缩进空格数（默认2）"),
    },
  },
  async ({ json, indent = 2 }) => {
    try {
      const parsed = JSON.parse(json);
      const formatted = JSON.stringify(parsed, null, indent);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                valid: true,
                formatted: formatted,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                valid: false,
                error: "无效的JSON",
                message: error.message,
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  }
);

// 启动服务器
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("开发者工具箱 MCP 服务器已启动");
}

main().catch(console.error);
