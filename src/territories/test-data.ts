// Test filesystem structure for development
// In production, this would be loaded from the backend

export interface FileNode {
  path: string;
  name: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileNode[];
}

export const testFilesystem: FileNode = {
  path: '/sandbox',
  name: 'sandbox',
  type: 'directory',
  children: [
    {
      path: '/sandbox/README.md',
      name: 'README.md',
      type: 'file',
      size: 245
    },
    {
      path: '/sandbox/src',
      name: 'src',
      type: 'directory',
      children: [
        {
          path: '/sandbox/src/app.ts',
          name: 'app.ts',
          type: 'file',
          size: 680
        },
        {
          path: '/sandbox/src/utils.ts',
          name: 'utils.ts',
          type: 'file',
          size: 420
        },
        {
          path: '/sandbox/src/components',
          name: 'components',
          type: 'directory',
          children: [
            {
              path: '/sandbox/src/components/Button.tsx',
              name: 'Button.tsx',
              type: 'file',
              size: 850
            },
            {
              path: '/sandbox/src/components/Modal.tsx',
              name: 'Modal.tsx',
              type: 'file',
              size: 1200
            },
            {
              path: '/sandbox/src/components/Form.tsx',
              name: 'Form.tsx',
              type: 'file',
              size: 1450
            }
          ]
        },
        {
          path: '/sandbox/src/hooks',
          name: 'hooks',
          type: 'directory',
          children: [
            {
              path: '/sandbox/src/hooks/useAuth.ts',
              name: 'useAuth.ts',
              type: 'file',
              size: 560
            },
            {
              path: '/sandbox/src/hooks/useData.ts',
              name: 'useData.ts',
              type: 'file',
              size: 380
            }
          ]
        }
      ]
    },
    {
      path: '/sandbox/docs',
      name: 'docs',
      type: 'directory',
      children: [
        {
          path: '/sandbox/docs/TODO.md',
          name: 'TODO.md',
          type: 'file',
          size: 520
        },
        {
          path: '/sandbox/docs/API.md',
          name: 'API.md',
          type: 'file',
          size: 2800
        },
        {
          path: '/sandbox/docs/GUIDE.md',
          name: 'GUIDE.md',
          type: 'file',
          size: 3200
        }
      ]
    },
    {
      path: '/sandbox/config',
      name: 'config',
      type: 'directory',
      children: [
        {
          path: '/sandbox/config/settings.json',
          name: 'settings.json',
          type: 'file',
          size: 450
        },
        {
          path: '/sandbox/config/database.yml',
          name: 'database.yml',
          type: 'file',
          size: 280
        }
      ]
    },
    {
      path: '/sandbox/tests',
      name: 'tests',
      type: 'directory',
      children: [
        {
          path: '/sandbox/tests/unit',
          name: 'unit',
          type: 'directory',
          children: [
            {
              path: '/sandbox/tests/unit/app.test.ts',
              name: 'app.test.ts',
              type: 'file',
              size: 1100
            },
            {
              path: '/sandbox/tests/unit/utils.test.ts',
              name: 'utils.test.ts',
              type: 'file',
              size: 890
            }
          ]
        },
        {
          path: '/sandbox/tests/integration',
          name: 'integration',
          type: 'directory',
          children: [
            {
              path: '/sandbox/tests/integration/api.test.ts',
              name: 'api.test.ts',
              type: 'file',
              size: 1600
            }
          ]
        }
      ]
    }
  ]
};